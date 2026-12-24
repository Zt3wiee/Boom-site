import type { Payload } from 'payload'

import { classify, flatten } from './siteStrings'

export type SyncResult = {
  keys: number
  created: number
  updated: number
  skipped: number
  zhMissing: string[]
  enMissing: string[]
}

/** Writes nested en/zh strings (shape of the original ui.ts) into the site-strings collection.
    Matched on (tenant, key): existing rows are left alone unless `overwrite` is set, so re-running never duplicates. */
export async function syncSiteStrings(
  payload: Payload,
  tenantId: number | string,
  src: { en: unknown; zh: unknown },
  opts: { apply: boolean; overwrite?: boolean },
): Promise<SyncResult> {
  const en = new Map(flatten(src.en).map((r) => [r.key, r.text]))
  const zh = new Map(flatten(src.zh).map((r) => [r.key, r.text]))
  const keys = [...new Set([...en.keys(), ...zh.keys()])]

  const existing = new Map<string, number | string>()
  const found = await payload.find({
    collection: 'site-strings',
    where: { tenant: { equals: tenantId } },
    pagination: false,
    depth: 0,
    select: { key: true },
  })
  for (const d of found.docs) existing.set(d.key as string, d.id)

  const res: SyncResult = { keys: keys.length, created: 0, updated: 0, skipped: 0, zhMissing: [], enMissing: [] }
  let order = 0
  for (const key of keys) {
    order += 1
    const e = en.get(key)
    const z = zh.get(key)
    if (e === undefined) res.enMissing.push(key)
    if (z === undefined) res.zhMissing.push(key)
    const id = existing.get(key)
    if (id !== undefined && !opts.overwrite) {
      res.skipped += 1
      continue
    }
    if (id !== undefined) res.updated += 1
    else res.created += 1
    if (!opts.apply) continue

    const { page, section } = classify(key)
    let docId = id
    if (docId === undefined) {
      const doc = await payload.create({
        collection: 'site-strings',
        locale: 'en',
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        data: { tenant: tenantId, key, page, section, order, text: e ?? '' } as any,
      })
      docId = doc.id
    } else if (e !== undefined) {
      await payload.update({ collection: 'site-strings', id: docId, locale: 'en', data: { text: e } })
    }
    if (z !== undefined) {
      await payload.update({ collection: 'site-strings', id: docId, locale: 'zh', data: { text: z } })
    }
  }
  return res
}
