import { sql } from '@payloadcms/db-postgres'
import { APIError, commitTransaction, initTransaction, killTransaction, type Endpoint, type Payload, type PayloadRequest, type Where } from 'payload'

import { isSuperAdmin } from '@/access/roles'

import {
  BOLD_KEYS, DEFAULT_TEXTS, ITEM_PAGES, PAGE_IDS, boldToStars, diffValues, isItemPage, itemId, itemSection, pageSections, problems, sameValues, starsToBold,
  type Id, type ItemPage, type SectionDef, type SectionValues,
} from './pageSections'
import { classify } from './siteStrings'
import { STATIONS, servicesOf, stationConflict, stationMap } from './stations'

/** Draft / publish / undo for one section of a page, or one project or tool. Every action runs in one database
    transaction that first locks the website's content, so it happens completely or not at all, and never at the
    same time as another one. */

type Tenant = { id: Id; slug: string; siteLocales?: string[] | null }
type Row = { id: Id; key: string; text?: Record<string, string | null> | null }
type Doc = Record<string, unknown> & { id: Id }
export type DraftDoc = { id: Id; rev: number; page: string; section: string; data: SectionValues; base: SectionValues; by?: string | null; updatedAt: string }
export type HistoryDoc = { id: Id; action: 'publish' | 'undo'; before: SectionValues; after: SectionValues; by?: string | null; createdAt: string; section: string }

const relId = (v: unknown): Id | null => (v && typeof v === 'object' ? (v as { id: Id }).id : ((v as Id | null | undefined) ?? null))
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export const canEditTenant = (user: unknown, tenantId: Id): boolean =>
  !!user &&
  (isSuperAdmin(user as never) ||
    ((user as { tenants?: { tenant?: unknown }[] }).tenants ?? []).some((t) => String(relId(t.tenant)) === String(tenantId)))

export const localesOf = (t: Tenant) => ['en', ...(t.siteLocales ?? []).filter((l) => l !== 'en')]

/** Drafts and history saved by the first About editor kept its photo in another place. */
const upgrade = (v: SectionValues & { photo?: Id | null }): SectionValues => {
  if (!v || !('photo' in v)) return v
  const { photo, ...rest } = v
  return { ...rest, images: { aboutPhoto: photo ?? null } }
}

/** Services can be added and removed while a draft waits, and after a publish: older versions of the names follow today's list. */
const align = (v: SectionValues, live: SectionValues): SectionValues => {
  const isName = (k: string) => k.startsWith('subs.')
  if (!v?.texts || !Object.keys(live.texts).some(isName)) return v
  const texts = Object.fromEntries(Object.entries(v.texts).filter(([k]) => !isName(k) || live.texts[k]))
  for (const [k, t] of Object.entries(live.texts)) if (isName(k)) texts[k] ??= t
  return { ...v, texts }
}

/** Everything the editor needs to know about a website's live texts. */
export async function loadSite(payload: Payload, tenant: Tenant, req?: PayloadRequest) {
  const w: Where = { tenant: { equals: tenant.id } }
  const strings = await payload.find({ collection: 'site-strings', where: w, sort: 'order', pagination: false, depth: 0, locale: 'all', select: { key: true, text: true }, req })
  const images = await payload.find({ collection: 'site-images', where: w, limit: 1, depth: 0, req })
  const shown = async (collection: 'work' | 'tools') =>
    (await payload.find({ collection, where: { and: [w, { draft: { equals: false } }] }, sort: collection === 'work' ? '-date' : 'order', limit: 1, depth: 0, select: { slug: true }, req })).docs[0]?.slug as string | undefined
  const rows = new Map((strings.docs as unknown as Row[]).map((r) => [r.key, r]))
  const en = new Map([...rows].map(([k, r]) => [k, r.text?.en ?? '']))
  if (rows.size) for (const [k, t] of Object.entries(DEFAULT_TEXTS)) if (!en.has(k)) en.set(k, t.en)
  return { tenant, rows, en, imagesDoc: images.docs[0] as unknown as Doc | undefined, locales: localesOf(tenant), ctx: { project: await shown('work'), tool: await shown('tools') } }
}
export type LoadedSite = Awaited<ReturnType<typeof loadSite>>

/** The word sections of a page that have something to edit on this website. */
export const defsOf = (site: LoadedSite, page: string) => pageSections(page, site.en, site.ctx).filter((d) => d.fields.length)

export function valuesOf(site: LoadedSite, def: SectionDef): SectionValues {
  const text = (key: string, l: string) => {
    const row = site.rows.get(key)
    const v = row ? (row.text?.[l] ?? null) : (DEFAULT_TEXTS[key]?.[l] ?? null)
    return v && BOLD_KEYS.includes(key) ? boldToStars(v) : v
  }
  return {
    texts: Object.fromEntries(def.fields.map((f) => [f.key, Object.fromEntries(site.locales.map((l) => [l, text(f.key, l)]))])),
    ...(def.images ? { images: Object.fromEntries(def.images.map((i) => [i.field, relId(site.imagesDoc?.[i.field])])) } : {}),
  }
}

/* ───────────── Projects and tools ───────────── */
const at = (doc: Doc, path: string): Record<string, string | null> | undefined => path.split('.').reduce((o, k) => (o as Record<string, unknown> | undefined)?.[k], doc as unknown) as never

export async function loadItem(payload: Payload, site: LoadedSite, page: ItemPage, id: Id, req?: PayloadRequest) {
  const doc = (await payload.find({ collection: ITEM_PAGES[page], where: { and: [{ id: { equals: id } }, { tenant: { equals: site.tenant.id } }] }, limit: 1, depth: 0, locale: 'all', req })).docs[0] as unknown as Doc | undefined
  if (!doc) return null
  const station = (k: string) => [...site.en].find(([key, v]) => /^belt\.stations\.\d+\.key$/.test(key) && v === k)?.[0].replace(/key$/, 'a')
  const stations = STATIONS.map((k) => ({ value: k as string, label: site.en.get(station(k) ?? '') || cap(k) }))
  const services = servicesOf(site.en).map((x) => ({ value: x.key, label: `${x.name} (${stations.find((s) => s.value === x.station)?.label})`, group: x.station }))
  const title = (doc.title as Record<string, string> | undefined)?.en ?? ''
  const def = itemSection(page, { id: doc.id, title, slug: String(doc.slug) }, services, stations)
  const values: SectionValues = {
    texts: Object.fromEntries(def.fields.map((f) => [f.key, Object.fromEntries(site.locales.map((l) => [l, at(doc, f.key)?.[l] ?? null]))])),
    ...(def.images ? { images: { cover: relId(doc.cover) } } : {}),
    more: {},
  }
  for (const m of def.more ?? []) {
    if (m.type === 'rich') for (const l of site.locales) values.more![`${m.name}.${l}`] = at(doc, m.name)?.[l] ?? null
    else if (m.name === 'visible') values.more!.visible = !doc.draft
    else if (m.type === 'gallery') values.more![m.name] = ((doc[m.name] as { image?: unknown }[] | null) ?? []).map((g) => relId(g.image)).filter((x) => x != null)
    else values.more![m.name] = doc[m.name] ?? (m.type === 'switch' ? false : m.type === 'services' ? [] : null)
  }
  return { doc, def, values }
}

/* ───────────── Actions ───────────── */
const byLabel = (req: PayloadRequest) => (req.user as { email?: string } | null)?.email ?? ''
const fail = (msg: string, status: number, data?: Record<string, unknown>): never => {
  throw new APIError(msg, status, data as never, true)
}

type Ctx = { req: PayloadRequest; tenant: Tenant; page: string; def: SectionDef; live: SectionValues; site: LoadedSite; item: Doc | null; draft: DraftDoc | null; body: Record<string, unknown> }

const where = (c: { tenant: Tenant; page: string; def: { id: string } }): Where => ({ and: [{ tenant: { equals: c.tenant.id } }, { page: { equals: c.page } }, { section: { equals: c.def.id } }] })

const GONE = 'One of the services was removed from your list. Nothing was changed. Please pick another service.'

/** Only what belongs to this section gets through, in the right shape. */
function clean(c: Ctx, input: unknown): SectionValues {
  const v = align((input ?? {}) as SectionValues, c.live) as Partial<SectionValues>
  const missing = () => fail('Something was missing from the request. Nothing was saved.', 400)
  const isId = (x: unknown): x is Id => typeof x === 'number' || (typeof x === 'string' && x.length < 60)
  const out: SectionValues = { texts: {} }
  for (const [key, langs] of Object.entries(c.live.texts)) {
    out.texts[key] = {}
    for (const l of Object.keys(langs)) {
      const t = v.texts?.[key]?.[l]
      if (t !== null && typeof t !== 'string') missing()
      if (typeof t === 'string' && t.length > 10000) fail('One of the texts is too long. Nothing was saved.', 400)
      out.texts[key][l] = t as string | null
    }
    // One value for all languages: a change always reaches every language.
    if (c.def.fields.find((f) => f.key === key)?.one && out.texts[key].en !== langs.en) for (const l of Object.keys(langs)) out.texts[key][l] = out.texts[key].en
  }
  if (c.live.images) {
    out.images = {}
    for (const k of Object.keys(c.live.images)) {
      const x = v.images?.[k]
      if (x !== null && !isId(x)) missing()
      out.images[k] = x as Id | null
    }
  }
  if (c.live.more) {
    out.more = {}
    for (const k of Object.keys(c.live.more)) {
      const m = c.def.more!.find((x) => x.name === k.split('.')[0])!
      const x = v.more?.[k]
      if (x === undefined) missing()
      if (m.type === 'services' && Array.isArray(x) && x.some((s) => !m.options?.some((o) => o.value === s))) fail(GONE, 400)
      const okay =
        m.type === 'switch' ? typeof x === 'boolean'
        : m.type === 'gallery' ? Array.isArray(x) && x.length <= 100 && x.every(isId)
        : m.type === 'services' ? Array.isArray(x) && x.every((s) => m.options?.some((o) => o.value === s))
        : m.type === 'select' ? x === null || x === '' || m.options?.some((o) => o.value === x)
        : m.type === 'rich' ? x === null || (typeof x === 'object' && !!(x as { root?: unknown }).root && JSON.stringify(x).length < 300000)
        : x === null || (typeof x === 'string' && x.length <= 2000)
      if (!okay) missing()
      out.more[k] = x === '' ? null : x
    }
  }
  return out
}

/** Pictures must still exist, and belong to this website. */
async function checkPictures(c: Ctx, v: SectionValues) {
  const ids = [...new Set([...Object.values(v.images ?? {}), ...((v.more?.gallery as Id[] | undefined) ?? [])].filter((x) => x != null).map(String))]
  if (!ids.length) return
  const m = await c.req.payload.find({ collection: 'media', where: { and: [{ id: { in: ids } }, { tenant: { equals: c.tenant.id } }] }, pagination: false, depth: 0, select: { alt: true }, req: c.req })
  if (m.docs.length !== ids.length) fail('A picture is no longer in the Images of this website. Nothing was changed. Please choose another picture.', 400)
}

/** Writes only what differs, one language at a time. */
async function writeLive(c: Ctx, to: SectionValues) {
  await checkPictures(c, to)
  const { payload } = c.req
  const d = diffValues(c.live, to)
  const opts = { depth: 0, req: c.req, context: { pageEditor: true } }
  if (c.item) return writeItem(c, to, d)
  for (const [key, loc] of d.texts) {
    const f = c.def.fields.find((x) => x.key === key)
    const raw = to.texts[key]?.[loc] ?? null
    const text = raw && f?.bold ? starsToBold(raw) : raw
    let row = c.site.rows.get(key)
    if (!row) {
      const start = DEFAULT_TEXTS[key]
      if (!start) fail('A text of this section no longer exists. Nothing was changed.', 409)
      // First change of a text that only had a built-in value so far: make its row, with the built-in words in every language.
      for (const l of c.site.locales) {
        const data = { text: start[l] ?? start.en }
        if (!row) row = (await payload.create({ collection: 'site-strings', locale: 'en', data: { ...data, key, ...classify(key), order: 9000, tenant: c.tenant.id } as never, ...opts })) as unknown as Row
        else await payload.update({ collection: 'site-strings', id: row.id, locale: l as never, data, ...opts })
      }
      c.site.rows.set(key, row!)
    }
    await payload.update({ collection: 'site-strings', id: row!.id, locale: loc as never, data: { text }, ...opts })
  }
  if (d.images.length) {
    const data = Object.fromEntries(d.images.map((k) => [k, to.images?.[k] ?? null])) as never
    if (c.site.imagesDoc) await payload.update({ collection: 'site-images', id: c.site.imagesDoc.id, data, ...opts })
    else await payload.create({ collection: 'site-images', data: { ...(data as object), tenant: c.tenant.id } as never, ...opts })
  }
}

async function writeItem(c: Ctx, to: SectionValues, d: ReturnType<typeof diffValues>) {
  const shared: Record<string, unknown> = {}
  const byLocale: Record<string, Record<string, unknown>> = {}
  for (const [key, loc] of d.texts) {
    const data = (byLocale[loc] ??= {})
    const [a, b] = key.split('.')
    if (b) data[a] = { ...((data[a] as object) ?? {}), [b]: to.texts[key][loc] || null }
    else data[a] = to.texts[key][loc] || null
  }
  for (const k of d.images) shared[k] = to.images?.[k] ?? null
  for (const k of d.more) {
    const v = to.more?.[k] ?? null
    const [name, loc] = k.split('.')
    if (loc) (byLocale[loc] ??= {})[name] = v
    else if (k === 'visible') shared.draft = !v
    else if (k === 'gallery') shared.gallery = ((v as Id[] | null) ?? []).map((image) => ({ image }))
    else shared[k] = v
  }
  const stationOf = stationMap(servicesOf(c.site.en))
  const subs = (to.more?.sub as string[] | undefined) ?? []
  if (subs.some((k) => !Object.hasOwn(stationOf, k))) fail(GONE, 400)
  const conflict = stationConflict(subs, stationOf)
  if (conflict) fail('The services must all belong to the same station. Nothing was changed.', 400)
  const locales = [...new Set(['en', ...Object.keys(byLocale)])]
  for (const loc of locales) {
    // Nothing left in this language: remove the translation, so visitors get English again (a name is required per language).
    const empty = loc !== 'en' && c.def.fields.every((f) => !to.texts[f.key]?.[loc]?.trim()) && diffValues({ texts: {}, more: {} }, { texts: {}, more: { b: to.more?.[`body.${loc}`] } }).more.length === 0
    if (empty) {
      const db = await transactionDb(c.req)
      const table = c.page === 'work' ? sql`work_locales` : sql`tools_locales`
      await db.execute(sql`delete from ${table} where _parent_id = ${Number(c.item!.id)} and _locale = ${loc}`)
      continue
    }
    const data = { ...(byLocale[loc] ?? {}), ...(loc === 'en' ? shared : {}) }
    if (Object.keys(data).length)
      await c.req.payload.update({ collection: ITEM_PAGES[c.page as ItemPage], id: c.item!.id, locale: loc as never, data: data as never, depth: 0, req: c.req, context: { pageEditor: true } })
  }
}

type Db = { execute: (q: unknown) => Promise<unknown> }
/** The database connection of the request's own transaction. */
async function transactionDb(req: PayloadRequest): Promise<Db> {
  const { sessions } = req.payload.db as unknown as { sessions?: Record<string, { db: Db }> }
  const session = sessions?.[String(await req.transactionID)]
  if (!session) throw new Error('No database transaction')
  return session.db
}

const addHistory = (c: Ctx, action: 'publish' | 'undo', after: SectionValues) =>
  c.req.payload.create({
    collection: 'page-history', depth: 0, req: c.req,
    data: { tenant: c.tenant.id as never, page: c.page, section: c.def.id, action, before: c.live as never, after: after as never, by: byLabel(c.req) },
  })

const revOf = (d: DraftDoc | null) => d?.rev ?? 0
const checkRev = (c: Ctx) => {
  if (Number(c.body.rev ?? 0) !== revOf(c.draft))
    fail(`${c.draft?.by || 'Someone'} saved this section after you opened it. Nothing was overwritten. Copy any words you want to keep, then reload the page.`, 409, { reason: 'draft' })
}

const actions: Record<string, (c: Ctx) => Promise<Record<string, unknown>>> = {
  async draft(c) {
    checkRev(c)
    const data = clean(c, c.body.data)
    const base = clean(c, c.body.base)
    await checkPictures(c, data)
    const fields = { data: data as never, base: base as never, rev: revOf(c.draft) + 1, by: byLabel(c.req) }
    if (c.draft) await c.req.payload.update({ collection: 'page-drafts', id: c.draft.id, data: fields, depth: 0, req: c.req })
    else await c.req.payload.create({ collection: 'page-drafts', data: { ...fields, tenant: c.tenant.id as never, page: c.page, section: c.def.id }, depth: 0, req: c.req })
    return { rev: fields.rev }
  },
  async discard(c) {
    checkRev(c)
    if (c.draft) await c.req.payload.delete({ collection: 'page-drafts', id: c.draft.id, depth: 0, req: c.req })
    return {}
  },
  async publish(c) {
    checkRev(c)
    if (!c.draft) fail('There is no draft to publish.', 409)
    const draft = c.draft!
    if (!sameValues(draft.base, c.live)) fail('The website changed after this draft was started. Nothing was published.', 409, { reason: 'live', live: c.live })
    if (sameValues(draft.data, c.live)) fail('This draft is the same as the website.', 409)
    const wrong = problems(c.def, draft.data, c.live)
    if (wrong.length) fail(`Nothing was published. ${wrong.join(' ')}`, 400)
    await writeLive(c, draft.data)
    await addHistory(c, 'publish', draft.data)
    // The published words are now on the website and in the history, so this draft is finished.
    await c.req.payload.delete({ collection: 'page-drafts', id: draft.id, depth: 0, req: c.req })
    return {}
  },
  /** Puts back what was live before the latest publish (or undo). Adds a history row; never touches drafts or older rows. */
  async undo(c) {
    const last = (await c.req.payload.find({ collection: 'page-history', where: where(c), sort: '-id', limit: 1, depth: 0, req: c.req })).docs[0] as unknown as HistoryDoc | undefined
    if (!last) fail('There is nothing to undo.', 409)
    if (String(last!.id) !== String(c.body.history)) fail('Someone published this section after you opened it. Nothing was changed. Reload the page to see the latest version.', 409, { reason: 'history' })
    if (!sameValues(align(upgrade(last!.after), c.live), c.live)) fail('The website was changed in another way since then, so undoing could lose words. Nothing was changed.', 409, { reason: 'live' })
    const before = align(upgrade(last!.before), c.live)
    await writeLive(c, before)
    await addHistory(c, 'undo', before)
    return {}
  },
  /** The Shown / Hidden switch on a project or tool card. Goes straight to the website, and can be undone like a publish. */
  async visibility(c) {
    if (!c.item) fail('Unknown section.', 404)
    if (typeof c.body.visible !== 'boolean') fail('Something was missing from the request. Nothing was changed.', 400)
    if (c.draft) fail('This one has a saved draft. Open it to publish the draft, or to change whether it is shown.', 409)
    const to = { ...c.live, more: { ...c.live.more, visible: c.body.visible } }
    if (sameValues(to, c.live)) return {}
    await writeLive(c, to)
    await addHistory(c, 'publish', to)
    return {}
  },
}

/** A new project or tool. It starts hidden, so visitors see nothing until it is published. */
async function createItem(req: PayloadRequest, tenant: Tenant, page: ItemPage, body: Record<string, unknown>) {
  const s = (k: string) => (typeof body[k] === 'string' ? (body[k] as string).trim() : '')
  const title = s('title')
  if (!title || title.length > 300) fail('Please write a name.', 400)
  const tmp = Math.random().toString(36).slice(2, 8)
  let data: Record<string, unknown>
  if (page === 'work') {
    if (!servicesOf((await loadSite(req.payload, tenant, req)).en).some((x) => x.key === s('service'))) fail('Please pick a service.', 400)
    data = { title, sub: [s('service')], slug: `new-project-${tmp}`, date: String(new Date().getFullYear()) }
  } else {
    if (!s('summary')) fail('Please write a short summary.', 400)
    data = { title, summary: s('summary'), slug: `new-tool-${tmp}` }
  }
  const doc = await req.payload.create({ collection: ITEM_PAGES[page], locale: 'en', data: { ...data, draft: true, tenant: tenant.id } as never, depth: 0, req, context: { pageEditor: true } })
  return doc.id
}

/** A new service: its station and its name are two texts of this website. Visitors see it once a shown project uses it. */
async function addService(req: PayloadRequest, site: LoadedSite, body: Record<string, unknown>) {
  const names = (body.names ?? {}) as Record<string, unknown>
  const name = (l: string) => (typeof names[l] === 'string' ? (names[l] as string).replace(/\s+/g, ' ').trim() : '')
  const station = String(body.station ?? '')
  if (!name('en')) fail('Please write a name.', 400)
  if (site.locales.some((l) => name(l).length > 60)) fail('This name is too long. Please use one to three words.', 400)
  if (!(STATIONS as readonly string[]).includes(station)) fail('Please choose a group.', 400)
  const list = servicesOf(site.en)
  if (list.some((x) => x.name.toLowerCase() === name('en').toLowerCase())) fail(`You already have a service called “${name('en')}”.`, 400)
  // The key never changes afterwards. It starts with a letter, because a number would turn the texts into a list.
  const slug = name('en').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')
  const start = /^[a-z]/.test(slug) ? slug : `service-${slug || Math.random().toString(36).slice(2, 8)}`
  const taken = (k: string) => site.rows.has(`subs.${k}.t`) || site.rows.has(`subs.${k}.s`)
  let key = start
  for (let i = 2; taken(key); i++) key = `${start}-${i}`
  const last = (await req.payload.find({ collection: 'site-strings', where: { tenant: { equals: site.tenant.id } }, sort: '-order', limit: 1, depth: 0, select: { order: true }, req })).docs[0]?.order ?? 0
  const opts = { depth: 0, req, context: { pageEditor: true } }
  for (const [k, text] of [[`subs.${key}.s`, () => station], [`subs.${key}.t`, name]] as const) {
    const row = await req.payload.create({ collection: 'site-strings', locale: 'en', data: { key: k, text: text('en'), ...classify(k), order: Math.max(9000, last + 1), tenant: site.tenant.id } as never, ...opts })
    for (const l of site.locales) if (l !== 'en' && text(l)) await req.payload.update({ collection: 'site-strings', id: row.id, locale: l as never, data: { text: text(l) }, ...opts })
  }
  return { key }
}

/** Only a service that no project uses, also not in an unpublished draft. */
async function removeService(req: PayloadRequest, site: LoadedSite, body: Record<string, unknown>) {
  const key = String(body.key ?? '')
  const service = servicesOf(site.en).find((x) => x.key === key)
  if (!service || !site.rows.has(`subs.${key}.s`)) fail('This service is no longer in your list. Reload the page.', 404)
  const uses = (v: unknown) => Array.isArray(v) && v.includes(key)
  const docs = (await req.payload.find({ collection: 'work', where: { tenant: { equals: site.tenant.id } }, pagination: false, depth: 0, locale: 'en', select: { sub: true, title: true }, req })).docs
  const used = docs.filter((d) => uses(d.sub))
  if (used.length) fail(`“${service!.name}” is used by ${used.length === 1 ? `the project “${used[0].title}”` : `${used.length} projects`}. Nothing was removed.`, 409)
  const draft = (await rawDrafts(req.payload, site.tenant.id, req)).find((d) => d.page === 'work' && uses(d.data.more?.sub))
  if (draft) fail(`“${service!.name}” is used in the draft of “${draft.data.texts?.title?.en || 'a project'}”. Nothing was removed.`, 409)
  for (const k of [`subs.${key}.s`, `subs.${key}.t`]) {
    const row = site.rows.get(k)
    if (row) await req.payload.delete({ collection: 'site-strings', id: row.id, depth: 0, req })
  }
  return {}
}
const serviceActions: Record<string, typeof addService | typeof removeService> = { 'add-service': addService, 'remove-service': removeService }

export const pageEditorEndpoint: Endpoint = {
  path: '/page-editor/:action',
  method: 'post',
  handler: async (req) => {
    const name = String(req.routeParams?.action)
    const run = Object.hasOwn(actions, name) ? actions[name] : null
    const no = (message: string, status: number) => Response.json({ errors: [{ message }] }, { status })
    const service = Object.hasOwn(serviceActions, name) ? serviceActions[name] : null
    if (!run && !service && name !== 'create') return no('Unknown action.', 404)
    if (!req.user) return no('You were logged out. Log in again in another tab, then try once more.', 401)
    const body = ((await req.json?.().catch(() => null)) ?? {}) as Record<string, unknown>
    if (!canEditTenant(req.user, body.tenant as Id)) return no('You do not have access to this website.', 403)
    const page = String(body.page)
    if (!PAGE_IDS.includes(page)) return no('Unknown page.', 404)

    const started = await initTransaction(req)
    try {
      const { payload } = req
      if (!started) throw new Error('No database transaction')
      await (await transactionDb(req)).execute(sql`select pg_advisory_xact_lock(hashtext(${`page-editor:${body.tenant}`}))`)
      const tenant = (await payload.findByID({ collection: 'tenants', id: body.tenant as number, depth: 0, req })) as unknown as Tenant
      if (service) {
        const site = await loadSite(payload, tenant, req)
        if (page !== 'work' || !site.rows.size) throw new APIError('Unknown page.', 404, undefined, true)
        const result = await service(req, site, body)
        await commitTransaction(req)
        return Response.json({ ok: true, ...result, state: (await sectionStates(payload, tenant, 'work', 'names'))?.states.names ?? {} })
      }
      if (!run) {
        if (!isItemPage(page)) throw new APIError('Unknown page.', 404, undefined, true)
        const id = await createItem(req, tenant, page, body)
        await commitTransaction(req)
        return Response.json({ ok: true, id })
      }
      const site = await loadSite(payload, tenant, req)
      const found = await findSection(payload, site, page, String(body.section), req)
      if (!found) throw new APIError('Unknown section.', 404, undefined, true)
      const c: Ctx = { req, tenant, page, def: found.def, live: found.live, site, item: found.item, draft: null, body }
      const draft = (await payload.find({ collection: 'page-drafts', where: where(c), limit: 1, depth: 0, req })).docs[0] as unknown as DraftDoc | undefined
      c.draft = draft ? { ...draft, data: align(upgrade(draft.data), c.live), base: align(upgrade(draft.base), c.live) } : null
      const result = await run(c)
      await commitTransaction(req)
      return Response.json({ ok: true, ...result, state: (await sectionStates(payload, tenant, page, c.def.id))?.states[c.def.id] })
    } catch (e) {
      await killTransaction(req)
      if (e instanceof APIError && e.isPublic) return Response.json({ errors: [{ message: e.message }], ...(e.data as object) }, { status: e.status })
      if ((e as Error).name === 'ValidationError') return no('One of the boxes has something the website cannot use. Nothing was changed. Please check your changes.', 400)
      req.payload.logger.error(e)
      return no('Something went wrong. Nothing was changed. Please try again.', 500)
    }
  },
}

async function findSection(payload: Payload, site: LoadedSite, page: string, section: string, req?: PayloadRequest): Promise<{ def: SectionDef; live: SectionValues; item: Doc | null } | null> {
  const id = itemId(section)
  if (id) {
    if (!isItemPage(page)) return null
    const it = await loadItem(payload, site, page, Number(id), req)
    return it && { def: it.def, live: it.values, item: it.doc }
  }
  const def = defsOf(site, page).find((d) => d.id === section)
  return def ? { def, live: valuesOf(site, def), item: null } : null
}

export type SectionState = { live: SectionValues; draft: { rev: number; data: SectionValues; base: SectionValues; by: string; at: string } | null; history: { id: Id; action: 'publish' | 'undo'; by: string; at: string }[] }

/** Sections of a page (or just `only`, which can also be a project or tool) with their live version, draft and history. */
export async function sectionStates(payload: Payload, tenant: Tenant, page: string, only?: string) {
  const site = await loadSite(payload, tenant)
  let list: { def: SectionDef; live: SectionValues }[]
  if (only) {
    const one = await findSection(payload, site, page, only)
    if (!one) return null
    list = [one]
  } else list = defsOf(site, page).map((def) => ({ def, live: valuesOf(site, def) }))
  const w: Where[] = [{ tenant: { equals: tenant.id } }, { page: { equals: page } }]
  const drafts = (await payload.find({ collection: 'page-drafts', where: { and: w }, pagination: false, depth: 0 })).docs as unknown as DraftDoc[]
  const states: Record<string, SectionState> = {}
  await Promise.all(list.map(async ({ def, live }) => {
    const d = drafts.find((x) => x.section === def.id)
    const h = (await payload.find({ collection: 'page-history', where: { and: [...w, { section: { equals: def.id } }] }, sort: '-id', limit: 10, depth: 0, select: { action: true, by: true, createdAt: true } })).docs as unknown as HistoryDoc[]
    states[def.id] = {
      live,
      draft: d ? { rev: d.rev, data: align(upgrade(d.data), live), base: align(upgrade(d.base), live), by: d.by ?? '', at: d.updatedAt } : null,
      history: h.map((x) => ({ id: x.id, action: x.action, by: x.by ?? '', at: x.createdAt })),
    }
  }))
  return { defs: list.map((x) => x.def), locales: site.locales, states, site }
}

/** Every draft of a website, with a readable name, for the dashboard. */
export async function listDrafts(payload: Payload, tenant: Tenant) {
  const docs = (await payload.find({ collection: 'page-drafts', where: { tenant: { equals: tenant.id } }, sort: '-updatedAt', pagination: false, depth: 0 })).docs as unknown as DraftDoc[]
  if (!docs.length) return []
  const site = await loadSite(payload, tenant)
  return docs.map((d) => ({
    page: d.page, section: d.section, by: d.by ?? '', at: d.updatedAt,
    name: itemId(d.section) ? d.data.texts?.title?.en || 'Untitled' : (defsOf(site, d.page).find((x) => x.id === d.section)?.name ?? d.section),
  }))
}
/** All drafts as saved, for the preview. */
export const rawDrafts = async (payload: Payload, tenantId: Id, req?: PayloadRequest) =>
  ((await payload.find({ collection: 'page-drafts', where: { tenant: { equals: tenantId } }, pagination: false, depth: 0, req })).docs as unknown as DraftDoc[]).map((d) => ({ ...d, data: upgrade(d.data) }))
