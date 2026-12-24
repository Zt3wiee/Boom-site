import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { hostFromHeaders } from '@/lib/hostDomain'
import { pageStates } from '@/lib/pageEditor'
import { describe } from '@/lib/siteStringLabels'

import { PageTextEditor, type EditorRow } from './PageTextEditor'
import { SectionEditor } from './SectionEditor'
import { resolveTenant, siteUrlFor } from './tenantContext'
import './dashboard.css'

/** Pages that have a page editor so far (the rest still use the Website text list). */
const PAGES: Record<string, { title: string; urlPath: string }> = {
  home: { title: 'Home page', urlPath: '/' },
  about: { title: 'About page', urlPath: '/about/' }, // drawn by SectionEditor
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

  // The About page uses the section editor (draft, preview, publish, undo). The other pages follow later.
  if (pageKey === 'about') {
    const { defs, states, locales: codes } = await pageStates(payload, tenant, pageKey)
    const shown = defs.filter((d) => d.fields.length)
    const pics = await payload.find({ collection: 'media', where: { tenant: { equals: tenant.id } }, pagination: false, depth: 0, select: { url: true, alt: true }, overrideAccess: false, user })
    const base = siteUrlFor(tenant, req.headers.get('host') ?? '', hostFromHeaders(req.headers))
    const wanted = String(searchParams?.section ?? '')
    return (
      <Frame><Gutter>
        {shown.length ? (
          <SectionEditor
            page="about"
            title="About page"
            intro={tenant.slug === 'tw' ? 'Called “BOOM” in the website menu. The sections below follow the website from top to bottom.' : 'The sections below follow the website from top to bottom.'}
            path="/about"
            siteUrl={base}
            sameSite={base.replace(/^https?:\/\//, '') === (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '')}
            tenantId={tenant.id}
            locales={codes.map((l) => ({ code: l, label: LOCALE_LABEL[l] ?? l }))}
            sections={shown}
            initial={states}
            first={shown.some((d) => d.id === wanted) ? wanted : shown[0].id}
            pictures={Object.fromEntries((pics.docs as { id: number | string; url?: string | null }[]).map((m) => [String(m.id), m.url ?? '']))}
            originalPhoto="/tw/jason-lecture.jpg"
          />
        ) : (
          <div className="boomdash"><h1>About page</h1><p className="boomdash__sub">This website has no About page yet.</p></div>
        )}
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
        />
      </div>
    </Gutter></Frame>
  )
}
