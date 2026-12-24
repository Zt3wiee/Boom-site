import type { CollectionSlug, FieldHook } from 'payload'

const slugify = (s: string) =>
  s.toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60)

/** A new entry starts with a temporary web address ("<prefix>…"). On the first save it becomes the title in web form
    (e.g. "The Four-Gear System" -> "the-four-gear-system"), made unique for the website. The owner never has to think
    about it; it can still be changed under "More options". Titles with no latin letters keep the temporary address. */
export const autoSlug = (collection: CollectionSlug, prefix: string): FieldHook =>
  async ({ value, siblingData, data, req, originalDoc }) => {
    if (typeof value !== 'string' || !value.startsWith(prefix)) return value
    const base = slugify(String(siblingData?.title ?? data?.title ?? '')) || value
    if (base === value) return value
    const tenant = (data as { tenant?: number | string | { id: number | string } } | undefined)?.tenant
    const tenantId = typeof tenant === 'object' && tenant ? tenant.id : tenant
    let candidate = base
    for (let n = 2; n < 50; n++) {
      const clash = await req.payload.find({
        collection,
        where: { and: [{ slug: { equals: candidate } }, ...(tenantId ? [{ tenant: { equals: tenantId } }] : []), ...(originalDoc?.id ? [{ id: { not_equals: originalDoc.id } }] : [])] },
        limit: 1,
        depth: 0,
        overrideAccess: true,
        req,
      })
      if (clash.totalDocs === 0) return candidate
      candidate = `${base}-${n}`
    }
    return value
  }
