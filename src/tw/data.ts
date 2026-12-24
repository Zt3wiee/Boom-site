import { cache } from 'react'
import { notFound } from 'next/navigation'

import { unflatten } from '@/lib/siteStrings'
import { STATION_OF, type SubKey } from '@/lib/stations'
import { getTenantForRequest } from '@/lib/tenant'

export const LOCALES = ['en', 'zh'] as const
export type Locale = (typeof LOCALES)[number]
export const isLocale = (v: string): v is Locale => (LOCALES as readonly string[]).includes(v)

export const other: Record<Locale, Locale> = { en: 'zh', zh: 'en' }
export const otherLabel: Record<Locale, string> = { en: '中文', zh: 'EN' }
export const htmlLang: Record<Locale, string> = { en: 'en', zh: 'zh-Hant' }

/** The interface strings are rows in the admin (site-strings), rebuilt into the nested shape of the original ui.ts. */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Strings = any

/** Resolves the Taiwan tenant + its site text for a locale, or null if this host is not the Taiwan site. */
export const getSite = cache(async (locale: string) => {
  if (!isLocale(locale)) return null
  const { payload, tenant } = await getTenantForRequest()
  if (!tenant || tenant.slug !== 'tw') return null
  const rows = await payload.find({
    collection: 'site-strings',
    where: { tenant: { equals: tenant.id } },
    sort: 'order',
    pagination: false,
    locale,
    fallbackLocale: 'en',
    depth: 0,
    select: { key: true, text: true },
  })
  if (!rows.docs.length) return null
  const imgDoc = (
    await payload.find({ collection: 'site-images', where: { tenant: { equals: tenant.id } }, limit: 1, depth: 1 })
  ).docs[0] as unknown as Record<string, unknown> | undefined
  const url = (v: unknown): string | undefined => (v && typeof v === 'object' && 'url' in v ? ((v as { url?: string }).url ?? undefined) : undefined)
  /** Pictures chosen in the admin; undefined = the website uses its built-in picture. */
  const images = {
    headerLogo: url(imgDoc?.headerLogo),
    aboutPhoto: url(imgDoc?.aboutPhoto),
    favicon: url(imgDoc?.favicon),
    shareImage: url(imgDoc?.shareImage),
  }
  const s: Strings = unflatten(rows.docs.map((d) => ({ key: d.key as string, text: (d.text as string) ?? '' })))
  return { payload, tenant, locale: locale as Locale, s, images }
})

export async function requireSite(locale: string) {
  const site = await getSite(locale)
  if (!site) notFound()
  return site
}

export const cats = (s: Strings) => [
  { key: 'all', label: s.pages.catsAll as string },
  ...(s.belt.stations as { key: string; a: string }[]).map((st) => ({ key: st.key, label: st.a })),
]

export type WorkItem = {
  id: string | number
  slug: string
  title: string
  client?: string
  liveUrl?: string
  date?: string
  year?: number
  sub: string[]
  category: string
  featured: boolean
  summary?: string
  arrived?: string
  real?: string
  made?: string
  outcome?: string
  body?: unknown
  cover?: string
  gallery: string[]
  accent: string
  accentAlt: string
  tint: string
}

const mediaUrl = (m: unknown): string | undefined =>
  m && typeof m === 'object' && 'url' in m ? ((m as { url?: string }).url ?? undefined) : undefined

/** Newest first on date (2023 / 2023-09 / 2023-09-14 compare as strings); undated sink; ties by title. */
export const byNewest = (a: WorkItem, b: WorkItem) => {
  const ad = a.date ?? '', bd = b.date ?? ''
  if (ad !== bd) return bd.localeCompare(ad)
  return a.title.localeCompare(b.title)
}

/** Published cases for a locale, newest first. Drafts never reach the public site. */
export const getWork = cache(async (locale: Locale): Promise<WorkItem[]> => {
  const site = await getSite(locale)
  if (!site) return []
  const r = await site.payload.find({
    collection: 'work',
    where: { and: [{ tenant: { equals: site.tenant.id } }, { draft: { equals: false } }] },
    locale,
    fallbackLocale: 'en',
    depth: 1,
    limit: 500,
    pagination: false,
  })
  return r.docs
    .map((d): WorkItem | null => {
      const sub = (d.sub ?? []) as string[]
      const first = sub[0] as SubKey | undefined
      if (!first || !(first in STATION_OF)) return null
      return {
        id: d.id,
        slug: d.slug,
        title: d.title,
        client: d.client ?? undefined,
        liveUrl: d.liveUrl ?? undefined,
        date: d.date ?? undefined,
        year: Number(d.date?.slice(0, 4)) || undefined,
        sub,
        category: STATION_OF[first],
        featured: !!d.featured,
        summary: d.summary ?? undefined,
        arrived: d.story?.arrived ?? undefined,
        real: d.story?.real ?? undefined,
        made: d.story?.made ?? undefined,
        outcome: d.story?.outcome ?? undefined,
        body: d.body ?? undefined,
        cover: mediaUrl(d.cover),
        gallery: (d.gallery ?? []).map((g) => mediaUrl(g.image)).filter(Boolean) as string[],
        accent: d.accent || '#004BEA',
        accentAlt: d.accentAlt || '#DD0D23',
        tint: d.tint || '#FAF9F7',
      }
    })
    .filter((x): x is WorkItem => !!x)
    .sort(byNewest)
})

export type ToolItem = {
  slug: string
  title: string
  kicker?: string
  summary: string
  order: number
  kind: 'tool' | 'note'
  station?: string
  pending: boolean
  body?: unknown
}

export const getTools = cache(async (locale: Locale): Promise<ToolItem[]> => {
  const site = await getSite(locale)
  if (!site) return []
  const r = await site.payload.find({
    collection: 'tools',
    where: { and: [{ tenant: { equals: site.tenant.id } }, { draft: { equals: false } }] },
    locale,
    fallbackLocale: 'en',
    depth: 0,
    limit: 200,
    pagination: false,
  })
  return r.docs
    .map((d) => ({
      slug: d.slug,
      title: d.title,
      kicker: d.kicker ?? undefined,
      summary: d.summary,
      order: d.order ?? 99,
      kind: (d.kind ?? 'tool') as 'tool' | 'note',
      station: d.station ?? undefined,
      pending: !!d.pending,
      body: d.body ?? undefined,
    }))
    .sort((a, b) => a.order - b.order)
})
