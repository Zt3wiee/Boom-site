/** Maps a request host (no port, lowercase) to the tenant `domain` it belongs to.
    Local dev: plain localhost -> DEV_TENANT_DOMAIN (default: the door); tw.localhost -> tw.boominno.com. */
export function domainForHost(host: string): string {
  if (host === 'localhost' || host === '127.0.0.1') return process.env.DEV_TENANT_DOMAIN ?? 'boominno.com'
  if (host.endsWith('.localhost')) return host.replace(/\.localhost$/, '.boominno.com')
  return host.replace(/^www\./, '')
}

/** Host from raw headers (proxy header first), lowercased, without port. */
export function hostFromHeaders(h: { get(name: string): string | null }): string {
  const raw = h.get('x-forwarded-host') ?? h.get('host') ?? ''
  return raw.split(',')[0].trim().split(':')[0].toLowerCase()
}
