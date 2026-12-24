import { headers } from 'next/headers'
import type { Payload } from 'payload'
import React from 'react'

import { PagesNavLinks } from './PagesNavLinks'
import { resolveTenant } from './tenantContext'

/** "Pages" at the top of the admin menu, for websites that have editable page texts. */
export async function PagesNav({ payload, user }: { payload: Payload; user?: unknown }) {
  if (!user) return null
  const tenant = await resolveTenant(payload, await headers(), user as never)
  if (!tenant) return null
  const { totalDocs } = await payload.count({ collection: 'site-strings', where: { tenant: { equals: tenant.id } } })
  return totalDocs ? <PagesNavLinks menuNames={tenant.slug === 'tw'} /> : null
}
