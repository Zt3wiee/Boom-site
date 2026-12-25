import { DefaultTemplate } from '@payloadcms/next/templates'
import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { isSuperAdmin } from '@/access/roles'
import { hostFromHeaders } from '@/lib/hostDomain'
import { listDrafts, sectionStates } from '@/lib/pageEditor'
import { ITEM_PAGES, PAGE_META, isItemPage, itemId } from '@/lib/pageSections'
import { STATIONS, servicesOf } from '@/lib/stations'

import { ItemCards, type ItemCard } from './ItemCards'
import { SectionEditor } from './SectionEditor'
import { resolveTenant, siteUrlFor } from './tenantContext'
import './dashboard.css'

const LOCALE_LABEL: Record<string, string> = { en: 'English', zh: '繁體中文', 'zh-hans': '简体中文', km: 'ខ្មែរ' }
const SMALL_WORDS = 'Small words (rarely changed)'
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** /admin/page-text/:page — edits one page section by section, or one project or tool (?section=item-5). */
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
      <Gutter>{children}</Gutter>
    </DefaultTemplate>
  )
  const Say = ({ title, text }: { title: string; text: string }) => (
    <Frame><div className="boomdash"><h1>{title}</h1><p className="boomdash__sub">{text}</p><Link className="boomdash__btn boomdash__btn--alt" href="/admin">Back to dashboard</Link></div></Frame>
  )
  const { req } = initPageResult
  const { payload, user } = req
  const page = (params?.segments as string[] | undefined)?.[1] ?? ''
  const meta = Object.hasOwn(PAGE_META, page) ? PAGE_META[page] : null
  if (!meta) return <Say title="Page not found" text="Pick a page in the menu on the left." />
  const tenant = await resolveTenant(payload, req.headers, user as never)
  if (!tenant) return <Say title="No website selected" text="Pick a website in “Editing website” (top of the menu) first." />

  const wanted = String(searchParams?.section ?? '')
  const item = isItemPage(page) ? itemId(wanted) : null
  const data = await sectionStates(payload, tenant, page, item ? wanted : undefined)
  if (!data) return <Say title="Not found" text="This item no longer exists, or belongs to another website." />
  if (!data.site.rows.size) return <Say title={meta.title} text="This website has no pages yet." />

  const pics = (await payload.find({ collection: 'media', where: { tenant: { equals: tenant.id } }, pagination: false, depth: 0, select: { url: true }, overrideAccess: false, user })).docs as { id: number | string; url?: string | null }[]
  const pictures = Object.fromEntries(pics.map((m) => [String(m.id), m.url ?? '']))
  const intro = (tenant.slug === 'tw' && meta.menu ? `${meta.menu.replace('in the menu', 'in the website menu')}. ` : `${meta.intro} `) + (page === 'shared' ? '' : 'The parts below follow the website from top to bottom.')
  const list = isItemPage(page) ? { label: page === 'work' ? 'Your projects' : 'Your tools', href: `/admin/page-text/${page}` } : undefined

  const { en } = data.site
  const services = servicesOf(en)
  const beltKey = (k: string) => [...en].find(([key, v]) => /^belt\.stations\.\d+\.key$/.test(key) && v === k)?.[0].replace(/key$/, 'a') ?? ''
  const stations = STATIONS.map((k) => ({ value: k as string, label: en.get(beltKey(k)) || cap(k) }))
  const stationName = (k?: string) => stations.find((s) => s.value === k)?.label ?? ''

  if (isItemPage(page) && !item && !data.defs.some((d) => d.id === wanted)) {
    const coll = ITEM_PAGES[page]
    const docs = (await payload.find({ collection: coll, where: { tenant: { equals: tenant.id } }, pagination: false, depth: 0, locale: 'en', sort: page === 'work' ? '-date' : 'order', overrideAccess: false, user })).docs as unknown as Record<string, unknown>[]
    const withDraft = new Set((await listDrafts(payload, tenant)).filter((d) => d.page === page).map((d) => d.section))
    const name = (k: string) => services.find((x) => x.key === k)?.name ?? cap(k)
    const cards: ItemCard[] = docs.map((d) => ({
      id: d.id as number, title: String(d.title ?? ''), hidden: !!d.draft, draft: withDraft.has(`item-${d.id}`), cover: pictures[String(d.cover)] ?? '',
      info: page === 'work' ? [((d.sub as string[]) ?? []).map(name).join(', '), String(d.date ?? '').slice(0, 4)].filter(Boolean).join(' · ') : [d.kind === 'note' ? 'Note' : 'Tool', d.pending ? 'text still being written' : ''].filter(Boolean).join(' · '),
    }))
    cards.sort((a, b) => Number(a.hidden) - Number(b.hidden)) // shown ones first, newest first inside each group
    return (
      <Frame>
        <ItemCards page={page} title={meta.title} intro={meta.intro} tenantId={tenant.id} cards={cards}
          services={services.map((x) => ({ value: x.key, label: `${x.name} (${stationName(x.station)})` }))}
          tabs={page === 'work' && data.defs.length ? [{ id: data.defs[0].id, name: SMALL_WORDS, draft: data.defs.some((d) => data.states[d.id].draft) }] : data.defs.map((d) => ({ id: d.id, name: d.name, draft: !!data.states[d.id].draft }))}
          note={page === 'tools' && ![...data.site.en].some(([k, v]) => /^nav\.\d+\.href$/.test(k) && v.startsWith('/tools')) ? 'This page is not in the website menu yet; your developer can add it.' : undefined} />
      </Frame>
    )
  }
  if (page === 'work' && !item) {
    const docs = (await payload.find({ collection: 'work', where: { tenant: { equals: tenant.id } }, pagination: false, depth: 0, select: { sub: true, draft: true }, overrideAccess: false, user })).docs as unknown as { sub?: string[] | null; draft?: boolean | null }[]
    for (const d of data.defs) if (d.id === 'names') for (const f of d.fields) {
      const key = f.key.split('.')[1]
      const using = docs.filter((x) => x.sub?.includes(key))
      const hidden = using.filter((x) => x.draft).length
      f.used = { shown: using.length - hidden, hidden, group: stationName(services.find((x) => x.key === key)?.station) }
    }
  }
  if (!data.defs.length) return <Say title={meta.title} text="This website does not have this page yet." />

  const base = siteUrlFor(tenant, req.headers.get('host') ?? '', hostFromHeaders(req.headers))
  return (
    <Frame>
      <SectionEditor
        key={`${tenant.id}-${page}-${item ?? ''}`}
        page={page}
        title={item ? data.defs[0].name : meta.title}
        intro={item ? data.defs[0].what : intro}
        path={meta.path}
        siteUrl={base}
        sameSite={base.replace(/^https?:\/\//, '') === (req.headers.get('x-forwarded-host') ?? req.headers.get('host') ?? '')}
        tenantId={tenant.id}
        locales={data.locales.map((l) => ({ code: l, label: LOCALE_LABEL[l] ?? l }))}
        sections={data.defs}
        initial={data.states}
        first={data.defs.some((d) => d.id === wanted) ? wanted : data.defs[0].id}
        pictures={pictures}
        stations={page === 'work' && !item ? stations : undefined}
        done={searchParams?.done ? String(searchParams.done) : undefined}
        list={list}
        group={page === 'work' && !item ? SMALL_WORDS : undefined}
        devHref={item && isSuperAdmin(user as never) ? `/admin/collections/${ITEM_PAGES[page as 'work' | 'tools']}/${item}` : undefined}
      />
    </Frame>
  )
}
