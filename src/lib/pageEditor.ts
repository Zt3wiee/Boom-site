import { sql } from '@payloadcms/db-postgres'
import { APIError, commitTransaction, initTransaction, killTransaction, type Endpoint, type Payload, type PayloadRequest, type Where } from 'payload'

import { isSuperAdmin } from '@/access/roles'

import { aboutSections, diffValues, sameValues, type SectionDef, type SectionValues } from './pageSections'

/** Draft / publish / undo for one section of a page. Every action runs in one database transaction that first
    locks the section, so it happens completely or not at all, and never at the same time as another one. */

type Id = number | string
type Tenant = { id: Id; slug: string; siteLocales?: string[] | null }
type Row = { id: Id; key: string; text?: Record<string, string | null> | null }
export type DraftDoc = { id: Id; rev: number; data: SectionValues; base: SectionValues; by?: string | null; updatedAt: string; section: string }
export type HistoryDoc = { id: Id; action: 'publish' | 'undo'; before: SectionValues; after: SectionValues; by?: string | null; createdAt: string; section: string }

const PAGES = ['about']
const relId = (v: unknown): Id | null => (v && typeof v === 'object' ? (v as { id: Id }).id : ((v as Id | null | undefined) ?? null))

export const canEditTenant = (user: unknown, tenantId: Id): boolean =>
  !!user &&
  (isSuperAdmin(user as never) ||
    ((user as { tenants?: { tenant?: unknown }[] }).tenants ?? []).some((t) => String(relId(t.tenant)) === String(tenantId)))

export const localesOf = (t: Tenant) => ['en', ...(t.siteLocales ?? []).filter((l) => l !== 'en')]

/** The live texts and photo of the About page, grouped into its sections. */
export async function loadLivePage(payload: Payload, tenant: Tenant, req?: PayloadRequest) {
  const [strings, images] = [
    await payload.find({
      collection: 'site-strings', where: { and: [{ tenant: { equals: tenant.id } }, { page: { equals: 'about' } }] },
      sort: 'order', pagination: false, depth: 0, locale: 'all', select: { key: true, text: true }, req,
    }),
    await payload.find({ collection: 'site-images', where: { tenant: { equals: tenant.id } }, limit: 1, depth: 0, req }),
  ]
  const rows = new Map((strings.docs as unknown as Row[]).map((r) => [r.key, r]))
  const defs = aboutSections(new Map([...rows].map(([k, r]) => [k, r.text?.en ?? ''])))
  const imagesDoc = images.docs[0] as unknown as { id: Id; aboutPhoto?: unknown } | undefined
  const locales = localesOf(tenant)
  const valuesOf = (def: SectionDef): SectionValues => ({
    texts: Object.fromEntries(def.fields.map((f) => [f.key, Object.fromEntries(locales.map((l) => [l, rows.get(f.key)?.text?.[l] ?? null]))])),
    ...(def.photo ? { photo: relId(imagesDoc?.aboutPhoto) } : {}),
  })
  return { rows, defs, imagesId: imagesDoc?.id ?? null, locales, valuesOf }
}

const byLabel = (req: PayloadRequest) => (req.user as { email?: string } | null)?.email ?? ''
const fail = (msg: string, status: number, data?: Record<string, unknown>): never => {
  throw new APIError(msg, status, data as never, true)
}

type Ctx = { req: PayloadRequest; tenant: Tenant; page: string; def: SectionDef; live: SectionValues; rows: Map<string, Row>; imagesId: Id | null; draft: DraftDoc | null; body: Record<string, unknown> }

const where = (c: { tenant: Tenant; page: string; def: { id: string } }): Where => ({ and: [{ tenant: { equals: c.tenant.id } }, { page: { equals: c.page } }, { section: { equals: c.def.id } }] })

/** Only the texts, languages and photo of this section get through; the photo must belong to the same website. */
async function clean(c: Ctx, input: unknown): Promise<SectionValues> {
  const v = (input ?? {}) as Partial<SectionValues>
  const out: SectionValues = { texts: {} }
  for (const [key, langs] of Object.entries(c.live.texts)) {
    out.texts[key] = {}
    for (const l of Object.keys(langs)) {
      const t = v.texts?.[key]?.[l]
      if (t !== null && typeof t !== 'string') fail('Some text was missing from the request. Nothing was saved.', 400)
      if (typeof t === 'string' && t.length > 10000) fail('One of the texts is too long. Nothing was saved.', 400)
      out.texts[key][l] = t as string | null
    }
  }
  if (c.def.photo) out.photo = v.photo ?? null
  return out
}

async function checkPhoto(c: Ctx, photo: Id | null | undefined) {
  if (photo == null) return
  const m = await c.req.payload.find({ collection: 'media', where: { and: [{ id: { equals: photo } }, { tenant: { equals: c.tenant.id } }] }, limit: 1, depth: 0, req: c.req })
  if (!m.docs.length) fail('That photo is no longer in the Images of this website. Nothing was changed. Please choose another photo.', 400)
}

/** Writes only what differs, one language at a time. */
async function writeLive(c: Ctx, to: SectionValues) {
  const d = diffValues(c.live, to)
  for (const [key, loc] of d.texts) {
    const row = c.rows.get(key)
    if (!row) fail('A text of this section no longer exists. Nothing was changed.', 409)
    await c.req.payload.update({
      collection: 'site-strings', id: row!.id, locale: loc as never, data: { text: to.texts[key]?.[loc] ?? null },
      depth: 0, overrideAccess: false, user: c.req.user, req: c.req, context: { pageEditor: true },
    })
  }
  if (d.photo) {
    await checkPhoto(c, to.photo)
    const data = { aboutPhoto: (to.photo ?? null) as never }
    if (c.imagesId != null) await c.req.payload.update({ collection: 'site-images', id: c.imagesId, data, depth: 0, req: c.req })
    else await c.req.payload.create({ collection: 'site-images', data: { ...data, tenant: c.tenant.id as never }, depth: 0, req: c.req })
  }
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
    const data = await clean(c, c.body.data)
    const base = await clean(c, c.body.base)
    await checkPhoto(c, data.photo)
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
    if (!sameValues(last!.after, c.live)) fail('The website was changed in another way since then, so undoing could lose words. Nothing was changed.', 409, { reason: 'live' })
    await writeLive(c, last!.before)
    await addHistory(c, 'undo', last!.before)
    return {}
  },
}

export const pageEditorEndpoint: Endpoint = {
  path: '/page-editor/:action',
  method: 'post',
  handler: async (req) => {
    const run = actions[String(req.routeParams?.action)]
    if (!run) return Response.json({ errors: [{ message: 'Unknown action.' }] }, { status: 404 })
    if (!req.user) return Response.json({ errors: [{ message: 'You were logged out. Log in again in another tab, then try once more.' }] }, { status: 401 })
    const body = ((await req.json?.().catch(() => null)) ?? {}) as Record<string, unknown>
    if (!canEditTenant(req.user, body.tenant as Id)) return Response.json({ errors: [{ message: 'You do not have access to this website.' }] }, { status: 403 })
    const page = String(body.page)
    if (!PAGES.includes(page)) return Response.json({ errors: [{ message: 'Unknown page.' }] }, { status: 404 })

    const started = await initTransaction(req)
    try {
      const { payload } = req
      const db = payload.db as unknown as { sessions?: Record<string, { db: { execute: (q: unknown) => Promise<unknown> } }> }
      const session = db.sessions?.[String(await req.transactionID)]
      if (!started || !session) throw new Error('No database transaction')
      await session.db.execute(sql`select pg_advisory_xact_lock(hashtext(${`page-editor:${body.tenant}:${page}`}))`)
      const tenant = (await payload.findByID({ collection: 'tenants', id: body.tenant as number, depth: 0, req })) as unknown as Tenant
      const live = await loadLivePage(payload, tenant, req)
      const def = live.defs.find((d) => d.id === body.section && d.fields.length)
      if (!def) throw new APIError('Unknown section.', 404, undefined, true)
      const c: Ctx = { req, tenant, page, def, live: live.valuesOf(def), rows: live.rows, imagesId: live.imagesId, draft: null, body }
      c.draft = ((await payload.find({ collection: 'page-drafts', where: where(c), limit: 1, depth: 0, req })).docs[0] as unknown as DraftDoc) ?? null
      const result = await run(c)
      await commitTransaction(req)
      return Response.json({ ok: true, ...result, state: await sectionState(payload, tenant, page, def.id) })
    } catch (e) {
      await killTransaction(req)
      if (e instanceof APIError && e.isPublic) return Response.json({ errors: [{ message: e.message }], ...(e.data as object) }, { status: e.status })
      req.payload.logger.error(e)
      return Response.json({ errors: [{ message: 'Something went wrong. Nothing was changed. Please try again.' }] }, { status: 500 })
    }
  },
}

export type SectionState = { live: SectionValues; draft: { rev: number; data: SectionValues; base: SectionValues; by: string; at: string } | null; history: { id: Id; action: 'publish' | 'undo'; by: string; at: string }[] }

export async function pageStates(payload: Payload, tenant: Tenant, page: string) {
  const live = await loadLivePage(payload, tenant)
  const w: Where[] = [{ tenant: { equals: tenant.id } }, { page: { equals: page } }]
  const drafts = (await payload.find({ collection: 'page-drafts', where: { and: w }, pagination: false, depth: 0 })).docs as unknown as DraftDoc[]
  const states: Record<string, SectionState> = {}
  for (const def of live.defs) {
    const d = drafts.find((x) => x.section === def.id)
    const h = (await payload.find({ collection: 'page-history', where: { and: [...w, { section: { equals: def.id } }] }, sort: '-id', limit: 10, depth: 0, select: { action: true, by: true, createdAt: true } })).docs as unknown as HistoryDoc[]
    states[def.id] = {
      live: live.valuesOf(def),
      draft: d ? { rev: d.rev, data: d.data, base: d.base, by: d.by ?? '', at: d.updatedAt } : null,
      history: h.map((x) => ({ id: x.id, action: x.action, by: x.by ?? '', at: x.createdAt })),
    }
  }
  return { defs: live.defs, locales: live.locales, states }
}
const sectionState = async (payload: Payload, tenant: Tenant, page: string, id: string) => (await pageStates(payload, tenant, page)).states[id]
