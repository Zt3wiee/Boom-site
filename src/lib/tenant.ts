import { headers } from 'next/headers.js'
import { getPayload } from 'payload'

import config from '@/payload.config'
import { domainForHost, hostFromHeaders } from '@/lib/hostDomain'

/** Host the request was addressed to, lowercased, without port. */
export async function getHost(): Promise<string> {
  return hostFromHeaders(await headers())
}

/** Tenant whose `domain` matches the request host. On plain localhost, falls back to the door tenant. */
export async function getTenantForRequest() {
  const payload = await getPayload({ config: await config })
  const host = await getHost()
  const domain = domainForHost(host)
  const { docs } = await payload.find({
    collection: 'tenants',
    where: { domain: { equals: domain } },
    limit: 1,
    depth: 0,
  })
  return { payload, tenant: docs[0] ?? null, host }
}
