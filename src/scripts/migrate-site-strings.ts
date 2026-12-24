/* Move a site's existing "Site text" JSON into one-row-per-string "Site strings".

   Dry run (default, writes nothing):  pnpm payload run src/scripts/migrate-site-strings.ts
   Apply:                              pnpm payload run src/scripts/migrate-site-strings.ts -- --apply
   Another site:                       ... -- --tenant=kh

   Rows are matched on (tenant, key); existing rows are skipped, so re-running never duplicates.
   The old Site text document is only read, never changed. */
import { getPayload } from 'payload'

import config from '../payload.config'
import { flatten } from '../lib/siteStrings'
import { syncSiteStrings } from '../lib/siteStringsSync'

const APPLY = process.argv.includes('--apply')
const slug = process.argv.find((a) => a.startsWith('--tenant='))?.split('=')[1] ?? 'tw'

const payload = await getPayload({ config })
const t = await payload.find({ collection: 'tenants', where: { slug: { equals: slug } }, limit: 1, depth: 0 })
const tenant = t.docs[0]
if (!tenant) throw new Error(`No tenant "${slug}"`)

const old = await payload.find({ collection: 'site-text', where: { tenant: { equals: tenant.id } }, limit: 1, depth: 0, locale: 'all' as never })
const strings = (old.docs[0] as { strings?: Record<string, unknown> } | undefined)?.strings
if (!strings) throw new Error(`No Site text document for "${slug}" — nothing to migrate`)

const en = strings.en ?? strings
const zh = strings.zh ?? {}
console.log(`Tenant ${slug} (id ${tenant.id}) — languages: ${(tenant as { siteLocales?: string[] }).siteLocales?.join(', ')}`)
console.log(`Source strings: en ${flatten(en).length} · zh ${flatten(zh).length}`)

const r = await syncSiteStrings(payload, tenant.id, { en, zh }, { apply: APPLY })
console.log(`${APPLY ? 'Done' : 'Dry run'}: ${r.keys} keys · ${APPLY ? '' : 'would '}create ${r.created} · already present ${r.skipped}`)
console.log(`Missing zh: ${r.zhMissing.length}${r.zhMissing.length ? ' → ' + r.zhMissing.slice(0, 10).join(', ') : ''}`)
console.log(`Missing en: ${r.enMissing.length}${r.enMissing.length ? ' → ' + r.enMissing.slice(0, 10).join(', ') : ''}`)
if (!APPLY) console.log('Nothing was written (dry run).')
process.exit(0)
