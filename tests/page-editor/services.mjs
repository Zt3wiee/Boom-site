/** Adding and removing services, on the test copy (:3001) and the TEST database only.
    Usage: TEST_PASSWORD=… node tests/page-editor/services.mjs <folder for pictures>   (after seed.ts) */
import { chromium } from '@playwright/test'
import 'dotenv/config'
import fs from 'fs'
import { createRequire } from 'module'

if (!/\/boom-site-test(\?|$)/.test(process.env.DATABASE_URL ?? '')) throw new Error('Not the test database')
const base = 'node_modules/.pnpm/', out = process.argv[2], O = 'http://tw.localhost:3001'
const pg = createRequire(import.meta.url)(`${process.cwd()}/${base}${fs.readdirSync(base).find((x) => /^pg@/.test(x))}/node_modules/pg`)
const db = new pg.Client({ connectionString: process.env.DATABASE_URL }); await db.connect()
const q = async (s, a) => (await db.query(s, a)).rows
let ok = 0, bad = 0
const check = (n, p, i = '') => { p ? ok++ : bad++; console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${p ? '' : '  ' + JSON.stringify(i).slice(0, 400)}`) }
const digest = async () => JSON.stringify([
  await q(`select md5(string_agg(row(s.id,s.tenant_id,s.key,s."order",l._locale,l.text)::text,'|' order by s.id,l._locale)) h from site_strings s left join site_strings_locales l on l._parent_id=s.id`),
  await q(`select md5(string_agg(row(parent_id,"order",value)::text,'|' order by parent_id,"order")) h, count(*)::int n from work_sub`), await q('select count(*)::int n from work')])
await db.query('delete from page_drafts'); await db.query('delete from page_history')
// leftovers of a run that stopped half-way
await db.query(`delete from work where id in (select _parent_id from work_locales where title like 'QZ%')`)
await db.query(`delete from site_strings where key ~ '^subs\\.(qz-|service-)'`)
const original = await digest()

const b = await chromium.launch({ channel: 'chrome' }), errs = []
const session = async (email, host = O) => {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 }, colorScheme: 'light', baseURL: host })
  const p = await ctx.newPage(); p.setDefaultTimeout(20000)
  p.on('pageerror', (e) => errs.push(e.message)); p.on('dialog', (d) => d.accept())
  if (email) { await p.goto('/admin/login'); await p.evaluate((d) => fetch('/api/users/login', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) }), { email, password: process.env.TEST_PASSWORD }) } else await p.goto('/en/about')
  const post = (action, body) => p.evaluate(async ([a, x]) => { const r = await fetch(`/api/page-editor/${a}`, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ tenant: 2, page: 'work', ...x }) }); return { status: r.status, ...(await r.json()) } }, [action, body])
  return { p, post }
}
const [tw, kh, sup, guest] = await Promise.all([session('tw1@test.local'), session('kh1@test.local', 'http://kh.localhost:3001'), session('super@test.local'), session(null)])
const visitor = async (path) => { const c = await b.newContext(); const t = await (await (await c.newPage()).goto(`${O}${path}`)).text(); await c.close(); return t }
const add = (s, en, station, x = {}) => s.post('add-service', { names: { en, ...x.names }, station, ...x.body })
const said = (r) => r.errors?.[0]?.message ?? ''

// ---- who may, and wrong input
let r = await add(guest, 'QZ', 'design'); check('a visitor cannot add', r.status === 401, r)
r = await add(kh, 'QZ', 'design'); check('a Cambodia account cannot add to Taiwan', r.status === 403, r)
r = await add(tw, 'QZ', 'design', { body: { tenant: 3 } }); check('a Taiwan account cannot add to Cambodia', r.status === 403, r)
r = await kh.post('remove-service', { key: 'care' }); check('a Cambodia account cannot remove from Taiwan', r.status === 403, r)
r = await add(kh, 'QZ', 'design', { body: { tenant: 3 } }); check('a website without pages gets no services', r.status === 404, r)
r = await add(tw, 'QZ', 'design', { body: { page: 'about' } }); check('only on the Work page', r.status === 404, r)
r = await add(tw, '  ', 'design'); check('a name is needed', r.status === 400, r)
r = await add(tw, 'QZ', 'other'); check('a real group is needed', r.status === 400, r)
r = await add(tw, 'x'.repeat(61), 'design'); check('a long name is refused', r.status === 400, r)
r = await add(tw, 'pACKaging', 'design'); check('a name that exists is refused', /already have/.test(said(r)), r)
r = await tw.post('remove-service', { key: 'web' }); check('a service in use cannot be removed', r.status === 409 && /used by \d+ projects/.test(said(r)), r)
r = await tw.post('remove-service', { key: '__proto__' }); check('an unknown service cannot be removed', r.status === 404, r)
check('none of this changed anything', (await digest()) === original)

// ---- a names draft and a published name live through adding and removing
const names = async () => { // current words of the section, read by saving nothing
  const o = {}; for (const x of await q(`select s.key, l._locale loc, l.text from site_strings s join site_strings_locales l on l._parent_id=s.id where s.tenant_id=2 and s.key ~ '^subs\\..*\\.t$' and l._locale in ('en','zh')`)) (o[x.key] ??= {})[x.loc] = x.text
  for (const k in o) for (const l of ['en', 'zh']) o[k][l] ??= null
  return { texts: o }
}
const n0 = await names(), n1 = structuredClone(n0); n1.texts['subs.web.t'].en = 'QZ Web'
await tw.post('draft', { section: 'names', rev: 0, base: n0, data: n1 }); r = await tw.post('publish', { section: 'names', rev: 1 }); check('a name can be published', r.status === 200, r)
const hist = r.state?.history?.[0]?.id
const n2 = structuredClone(n1); n2.texts['subs.web.t'].en = 'QZ Web 2'
await tw.post('draft', { section: 'names', rev: 0, base: n1, data: n2 })

// ---- like an owner
const { p } = tw, u = '/admin/page-text/work'
await p.goto(`${u}?section=names`); await p.frameLocator('.bse iframe').locator('#workGrid').waitFor()
await p.screenshot({ path: `${out}/s1-names.png` })
await p.getByRole('button', { name: '+ Add service' }).click()
await p.getByLabel('Name (English)').fill('QZ Video'); await p.getByLabel(/^Name \(繁/).fill('QZ影片'); await p.getByLabel('Campaigns', { exact: true }).check()
await p.screenshot({ path: `${out}/s2-form.png` })
await p.getByRole('button', { name: 'Add service', exact: true }).click()
await p.getByText('Service added.').waitFor()
const box = p.locator('[id="subs.qz-video.t|en"]'); await box.waitFor(); await p.waitForTimeout(500); await p.screenshot({ path: `${out}/s3-added.png` })
check('the new service is in the list with both names', (await box.inputValue()) === 'QZ Video' && (await p.locator('[id="subs.qz-video.t|zh"]').inputValue()) === 'QZ影片')
check('the waiting draft is still there', (await p.locator('[id="subs.web.t|en"]').inputValue()) === 'QZ Web 2')
r = await tw.post('undo', { section: 'names', history: hist }); check('an older publish can still be undone', r.status === 200 && r.state.live.texts['subs.web.t'].en === n0.texts['subs.web.t'].en && r.state.live.texts['subs.qz-video.t'].en === 'QZ Video', r)
await tw.post('discard', { section: 'names', rev: r.state?.draft?.rev ?? 1 })

await p.goto(u); await p.getByRole('button', { name: 'Add a project' }).click(); await p.getByLabel('Project name').fill('QZ Film'); const sel = p.locator('select[name=service]')
check('it is in the “Pick one” list', (await sel.locator('option').allInnerTexts()).includes('QZ Video (Campaigns)'), await sel.locator('option').allInnerTexts())
await sel.selectOption('qz-video'); await p.screenshot({ path: `${out}/s4-pick.png` })
await p.getByRole('button', { name: 'Add and continue' }).click(); await p.waitForURL(/section=item-/)
const id = p.url().match(/item-(\d+)/)[1], tick = (n) => p.locator('.bse__checks label', { hasText: n }).locator('input')
await tick('QZ Video').waitFor()
check('it is ticked in the project; other groups are grey', (await tick('QZ Video').isChecked()) && (await tick('Web').isDisabled()) && !(await tick('Events').isDisabled()))
await p.locator('.bse__checks').scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/s5-project.png` })
check('visitors do not see the hidden project', !(await visitor('/en/work')).includes('QZ'))
r = await tw.post('visibility', { section: `item-${id}`, visible: true }); check('the project can be shown', r.status === 200, r)
const [en, zh] = await Promise.all([visitor('/en/work'), visitor('/zh/work')])
check('visitors see the project under Campaigns with the new name', /data-cat="campaigns"/.test(en) && en.includes('QZ Video'), en.match(/data-cat="[^"]*"/g))
check('... and the Chinese name', zh.includes('QZ影片'))
await guest.p.goto('/en/work'); await guest.p.locator('.wfilter button', { hasText: 'Campaigns' }).click(); await guest.p.waitForTimeout(900); await guest.p.screenshot({ path: `${out}/s6-public.png` })
check('the Campaigns button shows it, and hides the Digital one', (await guest.p.getByText('QZ Film').first().isVisible()) && !(await guest.p.locator('.wcard[data-cat="digital"]').first().isVisible()))

// ---- cannot be removed while used, also not when only a draft uses it
r = await tw.post('remove-service', { key: 'qz-video' }); check('it cannot be removed while the project uses it', r.status === 409 && /QZ Film/.test(said(r)), r)
await p.goto(`${u}?section=names`); await box.waitFor(); check('a used service has no Remove button', !(await p.getByRole('button', { name: 'Remove QZ Video' }).count()))
await tw.post('visibility', { section: `item-${id}`, visible: false })
await add(tw, 'QZ Other', 'campaigns'); await add(tw, 'QZ 360', 'digital'); await add(tw, '攝影', 'design')
check('names without English letters get a safe key', (await q(`select key from site_strings where key ~ '^subs\\.service-.*\\.t$'`)).length === 1)
await p.goto(`${u}?section=item-${id}`); await tick('QZ Video').waitFor(); await tick('QZ Other').check(); await tick('QZ Video').uncheck()
await p.getByRole('button', { name: 'Save draft' }).click(); await p.getByText('Draft saved.').waitFor()
r = await tw.post('remove-service', { key: 'qz-other' }); check('a service used only in a draft cannot be removed', r.status === 409 && /draft of/.test(said(r)), r)
await p.getByRole('button', { name: 'Publish', exact: true }).click(); await p.getByRole('button', { name: 'Yes, publish' }).click(); await p.getByText('Published. Visitors').waitFor()
const last = (await q('select id from page_history order by id desc limit 1'))[0].id

await p.goto(`${u}?section=names`); await p.getByRole('button', { name: /words? visitors don/ }).click()
await p.getByRole('button', { name: 'Remove QZ Video' }).click(); await p.screenshot({ path: `${out}/s7-remove.png` }); await p.getByRole('button', { name: 'Yes, remove it' }).click()
await p.getByText('Service removed').waitFor(); check('it can be removed when nothing uses it', !(await box.count()))
r = await tw.post('undo', { section: `item-${id}`, history: last }); check('undo to a removed service is refused with a clear reason', r.status === 400 && /removed from your list/.test(said(r)), r)

// ---- technical screen, narrow screen
await sup.p.goto(`/admin/collections/work/${id}`); await sup.p.locator('.rs__multi-value', { hasText: 'QZ Other' }).waitFor(); check('the technical screen knows the new service', true)
r = await sup.p.evaluate(async (i) => { const f = async (sub) => (await fetch(`/api/work/${i}`, { method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ sub }) })).status; return [await f(['nothing']), await f(['web', 'identity']), await f(['qz-other', 'events'])] }, id)
check('the database refuses unknown services and mixed groups', r.join() === '400,400,200', r)
await p.setViewportSize({ width: 420, height: 900 }); await p.goto(`${u}?section=names`); await p.getByRole('button', { name: '+ Add service' }).click(); await p.screenshot({ path: `${out}/s8-phone.png` })
check('fits on a phone', (await p.evaluate(() => document.documentElement.scrollWidth - innerWidth)) <= 0)

// ---- put everything back
await sup.p.evaluate((i) => fetch(`/api/work/${i}`, { method: 'DELETE' }), id)
for (const x of await q(`select split_part(s.key,'.',2) k from site_strings s join site_strings_locales l on l._parent_id=s.id where s.key ~ '^subs\\..*\\.t$' and l._locale='en' and (l.text like 'QZ%' or l.text='攝影')`)) await tw.post('remove-service', { key: x.k })
await db.query('delete from page_drafts'); await db.query('delete from page_history')
check('everything is the same as before the test', (await digest()) === original)
check('no errors in the browser', !errs.length, errs)
await b.close(); await db.end(); console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0)
