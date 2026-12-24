import { Gutter } from '@payloadcms/ui'
import { headers } from 'next/headers'
import React from 'react'

import { STATION_OF, type SubKey } from '@/lib/stations'

import { resolveTenant } from './tenantContext'
import { WorkCards, type WorkCard } from './WorkCards'
import './dashboard.css'

/** The Projects list, shown as picture cards instead of a table (replaces the standard list screen for Projects). */
export default async function WorkList(props: { payload: import('payload').Payload; user?: unknown }) {
  const { payload, user } = props
  const tenant = await resolveTenant(payload, await headers(), user as never)
  let cards: WorkCard[] = []
  if (tenant) {
    const res = await payload.find({
      collection: 'work',
      where: { tenant: { equals: tenant.id } },
      pagination: false,
      depth: 1,
      locale: 'en',
      fallbackLocale: 'en',
      sort: '-date',
      overrideAccess: false,
      user: user as never,
    })
    cards = (res.docs as unknown as Record<string, unknown>[]).map((d) => {
      const sub = ((d.sub as string[]) ?? []).filter((k) => k in STATION_OF)
      const cover = d.cover && typeof d.cover === 'object' ? (d.cover as { url?: string }).url : undefined
      return {
        id: d.id as number | string,
        title: String(d.title ?? ''),
        station: sub.length ? STATION_OF[sub[0] as SubKey] : '',
        subs: sub,
        year: String(d.date ?? '').slice(0, 4),
        cover: cover ?? '',
        featured: !!d.featured,
        hidden: !!d.draft,
      }
    })
  }
  cards.sort((a, b) => Number(a.hidden) - Number(b.hidden)) // projects shown on the website first (stable: newest first inside each group)
  return (
    <Gutter>
      <div className="boomdash boompage">
        <WorkCards cards={cards} hasSite={!!tenant} tenantId={tenant?.id ?? null} />
      </div>
    </Gutter>
  )
}
