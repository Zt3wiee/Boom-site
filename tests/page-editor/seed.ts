/** Creates throw-away accounts in the TEST database only. Run: pnpm payload run tests/page-editor/seed.ts */
import { getPayload } from 'payload'

import config from '../../src/payload.config'

if (!/\/boom-site-test(\?|$)/.test(process.env.DATABASE_URL ?? '')) throw new Error('Refusing to run: this is not the test database')
const payload = await getPayload({ config })
const tenants = (await payload.find({ collection: 'tenants', pagination: false, depth: 0 })).docs
const id = (slug: string) => tenants.find((t) => t.slug === slug)!.id
const password = process.env.TEST_PASSWORD as string
if (!password) throw new Error('Set TEST_PASSWORD')
for (const [email, roles, slug] of [['tw1@test.local', 'user', 'tw'], ['tw2@test.local', 'user', 'tw'], ['kh1@test.local', 'user', 'kh'], ['super@test.local', 'super-admin', 'tw']] as const) {
  await payload.delete({ collection: 'users', where: { email: { equals: email } } })
  await payload.create({ collection: 'users', data: { email, password, roles: [roles], tenants: [{ tenant: id(slug) }] } as never })
}
console.log('seeded', JSON.stringify(Object.fromEntries(tenants.map((t) => [t.slug, t.id]))))
process.exit(0)
