import { Gutter } from '@payloadcms/ui'
import Link from 'next/link'
import type { AdminViewServerProps } from 'payload'
import React from 'react'

import { hostFromHeaders } from '@/lib/hostDomain'
import { listDrafts } from '@/lib/pageEditor'
import { PAGE_META } from '@/lib/pageSections'

import { resolveTenant, siteUrlFor } from './tenantContext'

import './dashboard.css'
import './sectionEditor.css'

const when = (iso: string) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

/** First screen of the admin: every page of the website, and everything that is saved but not published yet. */
export default async function Dashboard({ initPageResult }: AdminViewServerProps) {
  const { req } = initPageResult
  const { payload, user } = req
  const tenant = await resolveTenant(payload, req.headers, user as never)
  if (!tenant) return <NoSite />

  const siteUrl = siteUrlFor(tenant, req.headers.get('host') ?? '', hostFromHeaders(req.headers))
  const texts = await payload.count({ collection: 'site-strings', where: { tenant: { equals: tenant.id } }, overrideAccess: false, user })
  const pages = texts.totalDocs > 0
  const drafts = pages ? await listDrafts(payload, tenant) : []
  const count = (page: string) => drafts.filter((d) => d.page === page).length

  return (
    <Gutter>
      <div className="bdash">
        <h1>Your website</h1>
        <p>{pages ? 'Pick what you want to change. Visitors only see a change after you publish it.' : `You are editing ${tenant.name ?? tenant.slug}.`}</p>

        {pages && (
          <>
            {drafts.length > 0 && (
              <>
                <h2>Not published yet</h2>
                <ul className="bdash__drafts">
                  {drafts.map((d) => (
                    <li key={`${d.page}-${d.section}`}>
                      <span><b>{PAGE_META[d.page]?.name}: {d.name}</b><small>Saved {when(d.at)}{d.by && ` by ${d.by}`}</small></span>
                      <Link className="bse__b" href={`/admin/page-text/${d.page}?section=${d.section}`}>Open draft</Link>
                    </li>
                  ))}
                </ul>
              </>
            )}
            {([['Pages', ['home', 'about', 'services', 'work', 'tools']], ['On every page', ['header', 'footer', 'shared']]] as const).map(([title, ids]) => (
              <React.Fragment key={title}>
                <h2>{title}</h2>
                <ul className="bdash__pages">
                  {ids.map((id) => (
                    <li key={id}>
                      <Link href={`/admin/page-text/${id}`}>
                        <b>{PAGE_META[id].name}</b><small>{PAGE_META[id].note}</small>
                        {count(id) > 0 && <em>{count(id)} {count(id) === 1 ? 'draft' : 'drafts'}</em>}
                      </Link>
                    </li>
                  ))}
                </ul>
              </React.Fragment>
            ))}
            {!drafts.length && <p style={{ marginTop: 28 }}>You have no drafts. Everything you saved is on the website.</p>}
          </>
        )}

        <h2>More</h2>
        <div className="bdash__links">
          {tenant.slug === 'door' && <Link className="bse__b" href="/admin/collections/door">Edit the door page</Link>}
          {pages && <Link className="bse__b" href="/admin/collections/media">Your images</Link>}
          <a className="bse__b" href={siteUrl} target="_blank" rel="noreferrer">Open the website ↗</a>
        </div>
      </div>
    </Gutter>
  )
}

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
