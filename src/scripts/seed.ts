/* Seeds the four tenants and the door page. Safe to re-run (skips what exists).
   Run: pnpm payload run src/scripts/seed.ts */
import { getPayload } from 'payload'

import config from '../payload.config'

const TENANTS = [
  { name: 'Door (boominno.com)', slug: 'door', domain: 'boominno.com', locales: ['en'] as const },
  { name: 'BOOM / 擘 Business Design (Taipei)', slug: 'tw', domain: 'tw.boominno.com', locales: ['zh', 'en'] as const },
  { name: 'BOOM Marketing Solutions (Phnom Penh)', slug: 'kh', domain: 'kh.boominno.com', locales: ['km', 'en', 'zh-hans', 'zh'] as const },
  { name: 'BOOM AI Solutions (Phnom Penh)', slug: 'ai-kh', domain: 'ai-kh.boominno.com', locales: ['km', 'en', 'zh-hans', 'zh'] as const },
]

const links = (host: string, items: [string, string][]) => items.map(([label, loc]) => ({ label, url: `https://${host}/${loc}/` }))

const payload = await getPayload({ config })
const ids: Record<string, number | string> = {}

for (const t of TENANTS) {
  const found = await payload.find({ collection: 'tenants', where: { slug: { equals: t.slug } }, limit: 1 })
  ids[t.slug] = found.docs[0]
    ? found.docs[0].id
    : (await payload.create({ collection: 'tenants', data: { name: t.name, slug: t.slug, domain: t.domain, siteLocales: [...t.locales] } })).id
}

const exists = await payload.find({ collection: 'door', where: { tenant: { equals: ids.door } }, limit: 1 })
if (!exists.docs[0]) {
  await payload.create({
    collection: 'door',
    data: {
      tenant: ids.door as number,
      title: 'BOOM — Business Design · Taipei & Phnom Penh',
      description: 'A business design firm in Taipei and Phnom Penh. Choose where you are.',
      doors: [
        {
          mark: 'tw',
          greeting: '呷飽未？',
          greetingEn: 'Have you eaten yet?',
          place: '台北 · Taipei',
          firms: [{ name: 'BOOM / 擘 Business Design', links: links('tw.boominno.com', [['繁中', 'zh'], ['EN', 'en']]) }],
        },
        {
          mark: 'kh',
          greeting: 'ញ៉ាំបាយហើយឬនៅ?',
          greetingEn: 'Have you eaten yet?',
          place: 'ភ្នំពេញ · Phnom Penh',
          firms: [
            { name: 'BOOM Marketing Solutions', links: links('kh.boominno.com', [['ខ្មែរ', 'km'], ['EN', 'en'], ['简中', 'zh-hans'], ['繁中', 'zh']]) },
            { name: 'BOOM AI Solutions', links: links('ai-kh.boominno.com', [['ខ្មែរ', 'km'], ['EN', 'en'], ['简中', 'zh-hans'], ['繁中', 'zh']]) },
          ],
        },
      ],
      footer: 'Asking if you’ve eaten',
      footerEmphasis: 'is how we say hello.',
    },
  })
}
console.log('seeded', ids)
process.exit(0)
