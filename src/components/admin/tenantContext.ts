import { getTenantFromCookie } from '@payloadcms/plugin-multi-tenant/utilities'
import type { Payload } from 'payload'

import { isSuperAdmin } from '@/access/roles'
import { domainForHost, hostFromHeaders } from '@/lib/hostDomain'

export type Tenant = { id: number | string; name?: string | null; slug: string; domain: string; siteLocales?: string[] | null }

/** Website being edited: the one picked in the menu, else the one this address belongs to, else the account's first. */
export async function resolveTenant(
  payload: Payload,
  headers: Headers,
  user: { tenants?: { tenant?: unknown }[] } | null,
): Promise<Tenant | null> {
  const get = async (id: number | string) => {
    try {
      return (await payload.findByID({ collection: 'tenants', id, depth: 0, overrideAccess: false, user: user as never })) as unknown as Tenant
    } catch {
      return null
    }
  }
  const fromCookie = getTenantFromCookie(headers, payload.db.defaultIDType === 'number' ? 'number' : 'text')
  if (fromCookie != null) {
    const t = await get(fromCookie)
    if (t) return t
  }
  const byHost = await payload.find({ collection: 'tenants', where: { domain: { equals: domainForHost(hostFromHeaders(headers)) } }, limit: 1, depth: 0, overrideAccess: false, user: user as never })
  if (byHost.docs[0]) return byHost.docs[0] as unknown as Tenant
  const first = user?.tenants?.[0]?.tenant
  const id = typeof first === 'object' && first ? (first as { id: number | string }).id : (first as number | string | undefined)
  if (id != null) return get(id)
  if (isSuperAdmin(user as never)) {
    const any = await payload.find({ collection: 'tenants', limit: 1, depth: 0, sort: 'id', overrideAccess: false, user: user as never })
    return (any.docs[0] as unknown as Tenant) ?? null
  }
  return null
}

/** Public address of a tenant's site; on localhost it points at the local subdomain. */
export function siteUrlFor(t: Tenant, rawHost: string, host: string): string {
  if (host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost')) {
    const port = rawHost.split(':')[1]
    return `http://${t.slug === 'door' ? '' : `${t.slug}.`}localhost${port ? `:${port}` : ''}`
  }
  return `https://${t.domain}`
}
