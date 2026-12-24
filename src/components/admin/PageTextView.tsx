import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { hostFromHeaders } from '@/lib/hostDomain'
import { aboutPhotoSlot, describe } from '@/lib/siteStringLabels'

import { PageTextEditor, type EditorRow, type PictureSlot } from './PageTextEditor'
import { resolveTenant, siteUrlFor } from './tenantContext'
import './dashboard.css'

/** Pages that have a page editor so far (the rest still use the Website text list). */
const PAGES: Record<string, { title: string; urlPath: string }> = {
  home: { title: 'Home page', urlPath: '/' },
  about: { title: 'About page', urlPath: '/about/' },
  services: { title: 'Services page', urlPath: '/services/' },
  tools: { title: 'Tools page', urlPath: '/tools/' },
  work: { title: 'Work page', urlPath: '/work/' },
}
const LOCALE_LABEL: Record<string, string> = { en: 'English', zh: '繁體中文', 'zh-hans': '简体中文', km: 'ខ្មែរ' }

/** /admin/page-text/:page — every text of one page in reading order, all languages side by side. */
export default async function PageTextView(props: AdminViewServerProps) {
  const { initPageResult, params, searchParams } = props
  // Custom views get no admin frame by themselves: wrap in the standard one (menu, header).
  const Frame = ({ children }: { children: React.ReactNode }) => (
    <DefaultTemplate
      i18n={initPageResult.req.i18n}
      locale={initPageResult.locale}
      params={params}
      payload={initPageResult.req.payload}
      permissions={initPageResult.permissions}
      searchParams={searchParams}
      user={initPageResult.req.user || undefined}
      visibleEntities={initPageResult.visibleEntities}
    >
      {children}
    </DefaultTemplate>
  )
  const { req } = initPageResult
  const { payload, user } = req
  const pageKey = (params?.segments as string[] | undefined)?.[1] ?? ''
  const page = PAGES[pageKey]

  if (!page) {
    return (
      <Frame><Gutter>
        <div className="boomdash">
          <Link className="boomback" href="/admin">← Back to dashboard</Link>
          <h1>Page editor</h1>
          <p className="boomdash__sub">There is no page editor for “{pageKey}” yet. Use the Website text list instead.</p>
          <Link className="boomdash__btn boomdash__btn--alt" href="/admin/collections/site-strings">Open Website text</Link>
        </div>
      </Gutter></Frame>
    )
  }

  const tenant = await resolveTenant(payload, req.headers, user as never)
  if (!tenant) {
    return (
      <Frame><Gutter>
        <div className="boomdash">
          <h1>No website selected</h1>
          <p className="boomdash__sub">Pick a website in “Editing website” (top of the menu) first.</p>
        </div>
      </Gutter></Frame>
    )
  }

  const locales = ['en', ...(tenant.siteLocales ?? []).filter((l) => l !== 'en')]
  const byId = new Map<number | string, { id: number | string; key: string; order: number; texts: Record<string, string> }>()
  for (const loc of locales) {
    const res = await payload.find({
      collection: 'site-strings',
      where: { and: [{ tenant: { equals: tenant.id } }, { page: { equals: pageKey } }] },
      pagination: false,
      depth: 0,
      locale: loc as never,
      fallbackLocale: false,
      select: { key: true, text: true, order: true },
      overrideAccess: false,
      user,
    })
    for (const d of res.docs as { id: number | string; key: string; order?: number; text?: string | null }[]) {
      const row = byId.get(d.id) ?? { id: d.id, key: d.key, order: d.order ?? 0, texts: {} }
      row.texts[loc] = d.text ?? ''
      byId.set(d.id, row)
    }
  }

  const all = [...byId.values()]
  // English texts by key: used to name things like the quiz answers and About section headings
  const en = new Map(all.map((r) => [r.key, r.texts.en ?? '']))
  const rows: EditorRow[] = all
    .map((r) => ({ d: describe(pageKey, r.key, en), r }))
    .filter(({ d }) => !d.hide)
    .map(({ d, r }) => ({ group: d.group, label: d.label, rank: d.rank, id: r.id, key: r.key, texts: r.texts, order: r.order }))
    .sort((a, b) => a.rank - b.rank || a.order - b.order)
    .map((x) => ({ group: x.group, label: x.label, rank: x.rank, id: x.id, key: x.key, texts: x.texts }))

  const host = hostFromHeaders(req.headers)
  const base = siteUrlFor(tenant, req.headers.get('host') ?? '', host)
  const links = locales.map((l) => ({ label: l === 'en' ? 'View page ↗' : `${LOCALE_LABEL[l] ?? l} ↗`, href: `${base}/${l}${page.urlPath}` }))

  // Pictures that already exist on this page of the website (About: the founder photo). Other pages have none.
  let pictures: PictureSlot[] | undefined
  let siteImagesId: number | string | null = null
  if (pageKey === 'about') {
    const slot = aboutPhotoSlot(en)
    const imgs = await payload.find({ collection: 'site-images', where: { tenant: { equals: tenant.id } }, limit: 1, depth: 1, overrideAccess: false, user })
    const doc = imgs.docs[0] as { id: number | string; aboutPhoto?: { id: number | string; url?: string; alt?: string } | number | string | null } | undefined
    siteImagesId = doc?.id ?? null
    const ph = doc?.aboutPhoto && typeof doc.aboutPhoto === 'object' && doc.aboutPhoto.url ? { id: doc.aboutPhoto.id, url: doc.aboutPhoto.url, alt: doc.aboutPhoto.alt ?? '' } : null
    if (slot) {
      pictures = [{
        field: 'aboutPhoto', group: slot.group, rank: slot.rank, label: 'Photo',
        hint: 'Shown small next to the text. Visitors can click it to see it larger. Click “Change picture” to pick another one or upload a new one.',
        defaultUrl: '/tw/jason-lecture.jpg', defaultName: 'Original photo (Jason giving a lecture)', current: ph,
      }]
    }
  }

  // Station names (the big heading of each station) are shared with the Home page: point to them.
  const stationHints: Record<string, { text: string; cta: string; href: string }> = {}
  for (const r of rows) {
    const m = r.group.match(/^Station \d+( — [^›]*)?$/)
    if (m) stationHints[r.group] = { text: 'The big station name (for example “Strategy / Ideas”) is shared with the Home page.', cta: 'Edit it on the Home page', href: '/admin/page-text/home' }
  }

  return (
    <Frame><Gutter>
      <div className="boomdash boompage">
        <Link className="boomback" href="/admin">← Back to dashboard</Link>
        <PageTextEditor
          title={page.title}
          siteName={tenant.name ?? tenant.slug}
          locales={locales.map((l) => ({ code: l, label: LOCALE_LABEL[l] ?? l }))}
          rows={rows}
          links={links}
          groupHints={pageKey === 'services' ? stationHints : undefined}
          pictures={pictures}
          tenantId={tenant.id}
          siteImagesId={siteImagesId}
        />
      </div>
    </Gutter></Frame>
  )
}
