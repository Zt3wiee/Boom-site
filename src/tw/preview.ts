import { headers } from 'next/headers'

import { canEditTenant, pageStates } from '@/lib/pageEditor'

import type { requireSite } from './data'

/** Preview of unpublished About changes. Returns null (= the normal live page) unless the visitor is signed in
    on this address with an account that may edit this website. */
export async function aboutPreview(site: Awaited<ReturnType<typeof requireSite>>, query: Record<string, string | string[] | undefined>) {
  if (query.preview !== '1') return null
  const { payload, tenant, locale } = site
  const { user } = await payload.auth({ headers: await headers() })
  if (!canEditTenant(user, tenant.id)) return null

  const { defs, states } = await pageStates(payload, tenant as never, 'about')
  const s = structuredClone(site.s)
  let photo = site.images.aboutPhoto
  let drafts = 0
  for (const def of defs) {
    const st = states[def.id]
    if (!st.draft) continue
    drafts++
    for (const [key, langs] of Object.entries(st.draft.data.texts)) {
      const parts = key.split('.')
      const last = parts.pop() as string
      const node = parts.reduce((o, p) => o?.[p], s)
      if (node) node[last] = langs[locale] || langs.en || '' // same rule as the live site: no translation = English
    }
    if (def.photo) {
      const id = st.draft.data.photo
      const m = id == null ? null : (await payload.find({ collection: 'media', where: { and: [{ id: { equals: id } }, { tenant: { equals: tenant.id } }] }, limit: 1, depth: 0 })).docs[0]
      photo = m?.url ?? undefined
    }
  }
  return { s, photo, drafts, edit: typeof query.edit === 'string' ? query.edit : null }
}
