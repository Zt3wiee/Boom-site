import { headers } from 'next/headers'
import type { Payload } from 'payload'

import { canEditTenant, defsOf, loadItem, loadSite, rawDrafts } from '@/lib/pageEditor'
import { BOLD_KEYS, isItemPage, itemId, starsToBold, type Id, type SectionDef, type SectionValues } from '@/lib/pageSections'

import { mark } from './previewMark'

type Tenant = { id: Id; slug: string; siteLocales?: string[] | null }
export type Edit = { page: string; section: string; show: string[]; keys: string[] }
export type Preview = {
  drafts: number
  /** Set when the page is shown inside the editor: which part to show, and which texts can be clicked. */
  edit: Edit | null
  /** Project or tool to show although it is hidden. */
  item: string | null
  scrollTo: string | null
  /** Drafts of projects ("work:5") and tools ("tools:2"). */
  items: Map<string, SectionValues>
  media: Map<string, string>
}

/** Unpublished changes, for a signed-in editor of this website who asked for them. Everyone else gets null: the live website. */
export async function loadPreview(payload: Payload, tenant: Tenant): Promise<Preview | null> {
  const h = await headers()
  const q = new URLSearchParams(h.get('x-boom-query') ?? '')
  if (q.get('preview') !== '1') return null
  const { user } = await payload.auth({ headers: h })
  if (!canEditTenant(user, tenant.id)) return null

  const drafts = await rawDrafts(payload, tenant.id)
  const items = new Map(drafts.filter((d) => itemId(d.section)).map((d) => [`${d.page}:${itemId(d.section)}`, d.data]))
  const ids = [...new Set(drafts.flatMap((d) => [...Object.values(d.data.images ?? {}), ...((d.data.more?.gallery as Id[] | undefined) ?? [])]).filter((x) => x != null).map(String))]
  const pics = ids.length ? (await payload.find({ collection: 'media', where: { and: [{ id: { in: ids } }, { tenant: { equals: tenant.id } }] }, pagination: false, depth: 0 })).docs : []

  let edit: Edit | null = null
  const [page, section] = (q.get('edit') ?? '').split(':')
  if (page && section) {
    const site = await loadSite(payload, tenant)
    const id = itemId(section)
    const def: SectionDef | undefined = id ? (isItemPage(page) ? (await loadItem(payload, site, page, Number(id)))?.def : undefined) : defsOf(site, page).find((d) => d.id === section)
    if (def) edit = { page, section, show: (def.views[Number(q.get('view')) || 0] ?? def.views[0])?.show ?? [], keys: def.fields.map((f) => f.key) }
  }
  return {
    drafts: drafts.length, edit, items, scrollTo: q.get('at'),
    item: edit && itemId(section) ? `${page}:${itemId(section)}` : q.get('item'),
    media: new Map(pics.map((m) => [String(m.id), m.url ?? ''])),
  }
}

/** Puts the drafts of page sections over the live texts and pictures. */
export async function applyDrafts(payload: Payload, tenant: Tenant, preview: Preview, locale: string, texts: Map<string, string>, images: Record<string, string | undefined>) {
  for (const d of await rawDrafts(payload, tenant.id)) {
    if (itemId(d.section)) continue
    for (const [key, langs] of Object.entries(d.data.texts)) {
      const v = langs[locale] || langs.en || '' // same rule as the live site: no translation = English
      texts.set(key, BOLD_KEYS.includes(key) ? starsToBold(v) : v)
    }
    for (const [k, id] of Object.entries(d.data.images ?? {})) images[k] = id == null ? undefined : preview.media.get(String(id)) || undefined
  }
  const { edit } = preview
  if (!edit || itemId(edit.section)) return
  if (edit.section === 'voices') texts.set('voices.show', 'on') // the editor always shows the section being edited
  edit.keys.forEach((k, i) => {
    if (texts.has(k) && !/^rail\.|[hH]ref$|^voices\.show$/.test(k)) texts.set(k, mark(texts.get(k) as string, i))
  })
}

/** Puts a project's or tool's draft over the live document (as Payload returns it for one language). */
export function applyItemDraft<T extends { id: Id }>(preview: Preview, page: 'work' | 'tools', doc: T, locale: string): T {
  const id = `${page}:${doc.id}`
  const d = preview.items.get(id)
  const out = structuredClone(doc) as T & Record<string, unknown>
  const set = (path: string, v: unknown) => {
    const [a, b] = path.split('.')
    if (b) (out as Record<string, unknown>)[a] = { ...((out[a] as object) ?? {}), [b]: v }
    else (out as Record<string, unknown>)[a] = v
  }
  const pic = (x: Id | null | undefined) => (x == null ? null : { url: preview.media.get(String(x)) })
  if (d) {
    for (const [k, langs] of Object.entries(d.texts)) set(k, langs[locale] || langs.en || null)
    if (d.images) set('cover', pic(d.images.cover))
    for (const [k, v] of Object.entries(d.more ?? {})) {
      if (k === 'visible') set('draft', !v)
      else if (k === 'gallery') set('gallery', (v as Id[]).map((x) => ({ image: pic(x) })))
      else if (!k.includes('.')) set(k, v)
    }
    if (d.more && 'body.en' in d.more) set('body', d.more[`body.${locale}`] ?? d.more['body.en'])
  }
  if (preview.item === id) set('draft', false)
  const { edit } = preview
  if (edit && `${edit.page}:${itemId(edit.section)}` === id)
    edit.keys.forEach((k, i) => {
      const [a, b] = k.split('.')
      const v = b ? (out[a] as Record<string, unknown> | undefined)?.[b] : out[a]
      set(k, mark(String(v ?? ''), i))
    })
  return out
}
