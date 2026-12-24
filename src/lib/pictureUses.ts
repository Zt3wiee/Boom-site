import type { PayloadRequest } from 'payload'

const SLOTS: [string, string][] = [['headerLogo', 'logo (Header)'], ['aboutPhoto', 'photo (About)'], ['favicon', 'browser tab icon'], ['shareImage', 'picture for shared links']]

/** Where a picture is used, in words the owner knows. */
export async function pictureUses(req: PayloadRequest, id: number | string): Promise<string[]> {
  const { payload } = req
  const out: string[] = []
  const slots = await payload.find({ collection: 'site-images', where: { or: SLOTS.map(([f]) => ({ [f]: { equals: id } })) }, pagination: false, depth: 0, req })
  for (const d of slots.docs as unknown as Record<string, unknown>[]) for (const [f, name] of SLOTS) if (String(d[f]) === String(id)) out.push(name)
  const work = await payload.find({ collection: 'work', where: { or: [{ cover: { equals: id } }, { 'gallery.image': { equals: id } }] }, pagination: false, depth: 0, select: { title: true }, req })
  for (const w of work.docs) out.push(`project “${w.title}”`)
  const drafts = await payload.find({ collection: 'page-drafts', pagination: false, depth: 0, select: { data: true, page: true }, req })
  for (const d of drafts.docs) {
    const v = d.data as { images?: Record<string, unknown>; more?: { gallery?: unknown[] } }
    if ([...Object.values(v.images ?? {}), ...(v.more?.gallery ?? [])].some((x) => x != null && String(x) === String(id))) out.push('a saved draft')
  }
  return [...new Set(out)]
}
