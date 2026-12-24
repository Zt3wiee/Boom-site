import type { Metadata } from 'next'
import { headers } from 'next/headers.js'
import { notFound, redirect } from 'next/navigation'

import { Door } from '@/components/door/Door'
import type { Door as DoorDoc } from '@/payload-types'
import { getHost, getTenantForRequest } from '@/lib/tenant'

export const dynamic = 'force-dynamic'

async function load() {
  const { payload, tenant } = await getTenantForRequest()
  if (!tenant) return { tenant: null, door: null }
  if (tenant.slug !== 'door') return { tenant, door: null }
  const { docs } = await payload.find({ collection: 'door', where: { tenant: { equals: tenant.id } }, limit: 1, depth: 0 })
  return { tenant, door: docs[0] ?? null }
}

export async function generateMetadata(): Promise<Metadata> {
  const { door } = await load()
  return door ? { title: door.title, description: door.description ?? undefined } : {}
}

/** On a local machine the sites live at {sub}.localhost:PORT instead of {sub}.boominno.com. */
function localizeLinks(door: DoorDoc, host: string, port: string): DoorDoc {
  const re = /^https?:\/\/([a-z0-9-]+)\.boominno\.com/i
  return {
    ...door,
    doors: door.doors?.map((d) => ({
      ...d,
      firms: d.firms?.map((f) => ({
        ...f,
        links: f.links?.map((l) => ({ ...l, url: l.url.replace(re, `http://$1.localhost${port}`) })),
      })),
    })),
  }
}

export default async function Root() {
  const { tenant, door } = await load()
  if (!tenant) notFound()

  if (tenant.slug === 'tw') {
    const accept = (await headers()).get('accept-language') ?? ''
    redirect(/^en/i.test(accept) ? '/en/' : '/zh/')
  }
  if (tenant.slug === 'door' && door) {
    const host = await getHost()
    const hostHeader = (await headers()).get('host') ?? ''
    const port = hostHeader.includes(':') ? `:${hostHeader.split(':')[1]}` : ''
    const local = host === 'localhost' || host === '127.0.0.1' || host.endsWith('.localhost')
    return <Door door={local ? localizeLinks(door, host, port) : door} />
  }
  // kh and ai-kh frontends come later
  return (
    <div style={{ padding: 48, fontFamily: 'system-ui' }}>
      <h1>{tenant.name}</h1>
      <p>Site coming soon.</p>
    </div>
  )
}
