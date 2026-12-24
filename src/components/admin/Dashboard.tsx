import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import type { AdminViewServerProps, Where } from 'payload'
import React from 'react'

import { hostFromHeaders } from '@/lib/hostDomain'

import { resolveTenant, siteUrlFor } from './tenantContext'

import './dashboard.css'

/** Welcome page of the admin: big buttons for the three everyday jobs, a status summary and a to-do list.
    Counts only include what the signed-in account is allowed to read. */
export default async function Dashboard({ initPageResult }: AdminViewServerProps) {
  const { req } = initPageResult
  const { payload, user } = req
  const adminUser = user as ({ tenants?: { tenant?: unknown }[]; email?: string } & Record<string, unknown>) | null

  const tenant = await resolveTenant(payload, req.headers, adminUser)
  if (!tenant) return <NoSite />

  const count = async (collection: 'work' | 'media' | 'site-strings', where: Where = {}, locale?: string) =>
    (
      await payload.count({
        collection,
        where: { and: [{ tenant: { equals: tenant.id } }, where] },
        overrideAccess: false,
        user,
        ...(locale ? { locale: locale as never, fallbackLocale: false } : {}),
      })
    ).totalDocs

  const isDoor = tenant.slug === 'door'
  let texts = 0, live = 0, drafts = 0, noCover = 0, images = 0, missingTr = 0
  if (!isDoor) {
    ;[texts, live, drafts, noCover, images] = await Promise.all([
      count('site-strings'),
      count('work', { draft: { not_equals: true } }),
      count('work', { draft: { equals: true } }),
      count('work', { cover: { exists: false } }),
      count('media'),
    ])
    const rows = async (locale: string) =>
      (
        await payload.find({
          collection: 'site-strings',
          where: { tenant: { equals: tenant.id } },
          pagination: false,
          depth: 0,
          locale: locale as never,
          fallbackLocale: false,
          select: { key: true, text: true },
          overrideAccess: false,
          user,
        })
      ).docs as { key: string; text?: string | null }[]
    const en = (await rows('en')).filter((r) => r.text)
    for (const loc of (tenant.siteLocales ?? []).filter((l) => l !== 'en')) {
      const have = new Set((await rows(loc)).filter((r) => r.text).map((r) => r.key))
      missingTr += en.filter((r) => !have.has(r.key)).length
    }
  }

  const host = hostFromHeaders(req.headers)
  const siteUrl = siteUrlFor(tenant, req.headers.get('host') ?? '', host)
  const A = '/admin/collections'

  return (
    <Gutter>
    <div className="boomdash">
      <h1>Welcome back 👋</h1>
      <p className="boomdash__sub">
        Manage everything on <b>{tenant.name ?? tenant.slug}</b> ({tenant.domain}) from here. Pick what you want to do.
      </p>

      {isDoor ? (
        <div className="boomdash__cards">
          <Card icon="🚪" title="Edit the door page" text="The language and place chooser visitors see first on boominno.com." href={`${A}/door`} cta="Edit the door page" />
        </div>
      ) : (
        <>
          <div className="boomdash__cards">
            <Card icon="✎" title="Edit website text" text="Change headings, buttons, menus and any wording — in English and Chinese." stat={<><b>{texts}</b> pieces of text · <b>{missingTr}</b> missing a translation</>} href={`${A}/site-strings`} cta="Edit website text" />
            <Card icon="▦" title="Manage projects" text="Add or edit your work. Publish a project when it is ready to show." stat={<><b>{live}</b> live · <b>{drafts}</b> drafts</>} href={`${A}/work`} cta="Manage projects" />
            <Card icon="▣" title="Upload images" text="Add photos to your image library. Then pick them for a project or for the logo and website photos." stat={<><b>{images}</b> {images === 1 ? 'image' : 'images'} uploaded</>} href={`${A}/media/create`} cta="Upload images" />
            <Card icon="◐" title="Logo & website photos" text="Change the logo, the About page photo, the browser tab icon and the picture shown when your link is shared." stat={<>Pick from your image library</>} href={`${A}/site-images`} cta="Change logo & photos" />
          </div>

          <h2>Website status</h2>
          <div className="boomdash__status">
            <Stat n={live} label="Projects live on the site" ok />
            <Stat n={drafts} label="Projects still hidden (draft)" warn={drafts > 0} ok={drafts === 0} />
            <Stat n={noCover} label="Projects without a cover image" warn={noCover > 0} ok={noCover === 0} />
            <Stat n={missingTr} label="Texts missing a translation" warn={missingTr > 0} ok={missingTr === 0} />
          </div>

          <h2>Needs your attention</h2>
          {drafts + noCover + missingTr === 0 ? (
            <div className="boomdash__done">✓ All set — nothing needs your attention.</div>
          ) : (
            <div className="boomdash__todo">
              {drafts > 0 && <Row text={`${drafts} project${drafts === 1 ? ' is a draft' : 's are drafts'} — visitors can't see ${drafts === 1 ? 'it' : 'them'} yet`} href={`${A}/work?where[draft][equals]=true`} cta="Review drafts →" />}
              {noCover > 0 && <Row text={`${noCover} project${noCover === 1 ? ' has' : 's have'} no cover image`} href={`${A}/work?where[cover][exists]=false`} cta="Add covers →" />}
              {missingTr > 0 && <Row text={`${missingTr} piece${missingTr === 1 ? '' : 's'} of text ${missingTr === 1 ? 'is' : 'are'} missing a translation`} href={`${A}/site-strings`} cta="Review text →" />}
            </div>
          )}
        </>
      )}

      <div className="boomdash__foot">
        <a className="boomdash__btn boomdash__btn--alt" href={siteUrl} target="_blank" rel="noreferrer">View my website ↗</a>
        Tip: after you save, the change appears on your website straight away.
      </div>
    </div>
    </Gutter>
  )
}

function Card(p: { icon: string; title: string; text: string; stat?: React.ReactNode; href: string; cta: string }) {
  return (
    <div className="boomdash__card">
      <div className="boomdash__icon">{p.icon}</div>
      <h3>{p.title}</h3>
      <p>{p.text}</p>
      {p.stat && <div className="boomdash__stat">{p.stat}</div>}
      <Link className="boomdash__btn" href={p.href}>{p.cta}</Link>
    </div>
  )
}
const Stat = (p: { n: number; label: string; ok?: boolean; warn?: boolean }) => (
  <div className={`boomdash__st ${p.warn ? 'boomdash__st--warn' : p.ok ? 'boomdash__st--ok' : ''}`}><b>{p.n}</b><span>{p.label}</span></div>
)
const Row = (p: { text: string; href: string; cta: string }) => (
  <div><span>{p.text}</span><Link href={p.href}>{p.cta}</Link></div>
)

function NoSite() {
  return (
    <Gutter><div className="boomdash boomdash__empty">
      <div className="big">🔒</div>
      <h1>Your account isn&apos;t connected to a website yet</h1>
      <p className="boomdash__sub" style={{ margin: '10px auto 22px' }}>
        Ask your administrator to add your account to a website. Once that&apos;s done, log in again and your dashboard will appear here.
      </p>
      <Link className="boomdash__btn boomdash__btn--alt" href="/admin/logout">Log out</Link>
    </div></Gutter>
  )
}
