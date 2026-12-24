import { Gutter } from '@payloadcms/ui'
import { headers } from 'next/headers'
import React from 'react'

import { ToolCards, type ToolCard } from './ToolCards'
import { resolveTenant } from './tenantContext'
import './dashboard.css'

/** The Tools list, shown as cards instead of a table (replaces the standard list screen for Tools). */
export default async function ToolsList(props: { payload: import('payload').Payload; user?: unknown }) {
  const { payload, user } = props
  const tenant = await resolveTenant(payload, await headers(), user as never)
  let cards: ToolCard[] = []
  if (tenant) {
    const res = await payload.find({
      collection: 'tools',
      where: { tenant: { equals: tenant.id } },
      pagination: false,
      depth: 0,
      locale: 'en',
      fallbackLocale: 'en',
      sort: 'order',
      overrideAccess: false,
      user: user as never,
    })
    cards = (res.docs as unknown as Record<string, unknown>[]).map((d) => ({
      id: d.id as number | string,
      title: String(d.title ?? ''),
      kicker: (d.kicker as string) ?? '',
      summary: String(d.summary ?? ''),
      kind: (d.kind as 'tool' | 'note') ?? 'tool',
      station: (d.station as string) ?? '',
      pending: !!d.pending,
      hidden: !!d.draft,
    }))
  }
  return (
    <Gutter>
      <div className="boomdash boompage">
        <ToolCards cards={cards} hasSite={!!tenant} />
      </div>
    </Gutter>
  )
}
