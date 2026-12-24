/** Safety tests for the page editor, against the dev server on :3001 and the TEST database only.
    Run: TEST_PASSWORD=… node tests/page-editor/api.mjs   (after seed.ts) */
import 'dotenv/config'
import fs from 'fs'
import http from 'http'
import { createRequire } from 'module'

if (!/\/boom-site-test(\?|$)/.test(process.env.DATABASE_URL ?? '')) throw new Error('Not the test database')
const base = 'node_modules/.pnpm/'
const pg = createRequire(import.meta.url)(`${process.cwd()}/${base}${fs.readdirSync(base).find((x) => /^pg@/.test(x))}/node_modules/pg`)
const db = new pg.Client({ connectionString: process.env.DATABASE_URL })
await db.connect()

let ok = 0, bad = 0
const check = (name, pass, info = '') => { pass ? ok++ : bad++; console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${pass ? '' : '  ' + JSON.stringify(info).slice(0, 400)}`) }
const call = (host, method, path, { cookie, body } = {}) => new Promise((res, rej) => {
  const data = body ? JSON.stringify(body) : undefined
  const r = http.request({ host: '127.0.0.1', port: 3001, method, path, headers: { host: `${host}:3001`, ...(cookie ? { cookie } : {}), ...(data ? { 'content-type': 'application/json', 'content-length': Buffer.byteLength(data) } : {}) } }, (m) => {
    let t = ''; m.setEncoding('utf8'); m.on('data', (c) => (t += c)); m.on('end', () => { let j; try { j = JSON.parse(t) } catch { /* html */ } res({ status: m.statusCode, text: t, json: j, headers: m.headers }) })
  }); r.on('error', rej); r.end(data)
})
const TW = 'tw.localhost', KH = 'kh.localhost'
const login = async (host, email) => { const r = await call(host, 'POST', '/api/users/login', { body: { email, password: process.env.TEST_PASSWORD } }); return r.json?.token ? `payload-token=${r.json.token}` : null }
const [tw1, tw2, kh1, sup] = await Promise.all([login(TW, 'tw1@test.local'), login(TW, 'tw2@test.local'), login(KH, 'kh1@test.local'), login(TW, 'super@test.local')])
check('all test accounts can log in on their own address', tw1 && tw2 && kh1 && sup)
check('a Cambodia account cannot log in on the Taiwan address', !(await login(TW, 'kh1@test.local')))

const act = (cookie, action, body, host = TW) => call(host, 'POST', `/api/page-editor/${action}`, { cookie, body: { tenant: 2, page: 'about', ...body } })
const page = async (cookie, q = '', l = 'en') => (await call(TW, 'GET', `/${l}/about${q}`, { cookie })).text
// every text by key and language (not Payload's internal translation row number, which changes on every save)
const digest = async () => (await db.query(`select md5(string_agg(row(s.id,s.tenant_id,s.key,s.page,s.section,s."order",l._locale,l.text)::text,'|' order by s.id,l._locale)) h from site_strings s left join site_strings_locales l on l._parent_id=s.id`)).rows[0].h
const n = async (t) => (await db.query(`select count(*)::int n from ${t}`)).rows[0].n
await db.query('delete from page_drafts'); await db.query('delete from page_history')
const original = await digest()
const T = 'pages.about.title', L = 'pages.about.lede'

// current live values come from a no-op round trip: read them from the database
const live = async (keys) => { const o = {}; for (const k of keys) { o[k] = {}; for (const r of (await db.query(`select l._locale loc, l.text from site_strings s join site_strings_locales l on l._parent_id=s.id where s.key=$1 and s.tenant_id=2`, [k])).rows) o[k][r.loc] = r.text } return { texts: o } }
const TOP = ['pages.about.eyebrow', T, L]
const base0 = await live(TOP)
const edit = (v, k, l, t) => { const c = structuredClone(v); c.texts[k][l] = t; return c }

// ---- draft
let r = await act(tw1, 'draft', { section: 'top', rev: 0, base: base0, data: edit(base0, T, 'en', 'DRAFT-TITLE-1') })
check('save draft works', r.status === 200 && r.json.state.draft.rev === 1, r)
check('saving a draft does not change any live text', (await digest()) === original)
check('visitors do not see the draft', !(await page()).includes('DRAFT-TITLE-1'))
check('visitors do not see the draft with the preview address', !(await page(null, '?preview=1')).includes('DRAFT-TITLE-1'))
check('a signed-in Taiwan editor sees the draft in preview', (await page(tw1, '?preview=1')).includes('DRAFT-TITLE-1'))
check('that editor still sees the live page without preview', !(await page(tw1)).includes('DRAFT-TITLE-1'))
check('a Cambodia login gets no Taiwan preview', !(await page(kh1, '?preview=1')).includes('DRAFT-TITLE-1'))

// ---- separation
for (const a of ['draft', 'publish', 'undo', 'discard']) {
  const x = await act(kh1, a, { section: 'top', rev: 1, base: base0, data: base0 }, KH); check(`Cambodia account cannot ${a} Taiwan content`, x.status === 403, x)
  const y = await act(tw1, a, { tenant: 3, section: 'top', rev: 0, base: base0, data: base0 }); check(`Taiwan account cannot ${a} Cambodia content`, y.status === 403, y)
  const z = await act(null, a, { section: 'top', rev: 1 }); check(`visitor cannot ${a}`, z.status === 401, z)
}
for (const c of ['page-drafts', 'page-history']) {
  r = await call(KH, 'GET', `/api/${c}`, { cookie: kh1 }); check(`Cambodia account cannot read Taiwan ${c}`, r.json?.docs?.length === 0, r)
  r = await call(TW, 'GET', `/api/${c}`); check(`visitor cannot read ${c}`, r.status === 403, r)
}
const draftId = (await db.query('select id from page_drafts')).rows[0].id
for (const who of [tw1, sup]) { r = await call(TW, 'DELETE', `/api/page-drafts/${draftId}`, { cookie: who }); check('drafts cannot be deleted around the editor', r.status === 403, r) }

// ---- two people
r = await act(tw2, 'draft', { section: 'top', rev: 0, base: base0, data: edit(base0, T, 'en', 'OTHER') })
check('a second editor cannot overwrite a newer draft', r.status === 409, r)
r = await act(tw2, 'publish', { section: 'top', rev: 0 }); check('a second editor cannot publish a draft they have not seen', r.status === 409, r)
const race = await Promise.all([tw1, tw2, tw1, tw2].map((c, i) => act(c, 'draft', { section: 'end', rev: 0, base: { texts: {} }, data: { texts: {} } }).then(() => i)))
const endBase = await live(['pages.about.cta'])
const race2 = await Promise.all([tw1, tw2, tw1, tw2].map((c, i) => act(c, 'draft', { section: 'end', rev: 0, base: endBase, data: edit(endBase, 'pages.about.cta', 'en', `RACE-${i}`) })))
check('four saves at the same moment: exactly one wins', race.length === 4 && race2.filter((x) => x.status === 200).length === 1 && race2.filter((x) => x.status === 409).length === 3, race2.map((x) => x.status))

// ---- failed publish (the test database refuses the Chinese text, after the English one was written)
await db.query(`create or replace function t_fail() returns trigger as $$ begin if new.text='FAIL-HERE' then raise exception 'test failure'; end if; return new; end $$ language plpgsql`)
await db.query(`create or replace trigger t_fail before insert or update on site_strings_locales for each row execute function t_fail()`)
r = await act(tw1, 'draft', { section: 'top', rev: 1, base: base0, data: edit(edit(base0, T, 'en', 'HALF-PUBLISHED'), L, 'zh', 'FAIL-HERE') })
check('draft can be saved again', r.json?.state?.draft?.rev === 2, r)
r = await act(tw1, 'publish', { section: 'top', rev: 2 })
check('a publish that breaks half-way reports an error', r.status === 500, r)
check('... and changes nothing at all on the website', (await digest()) === original)
check('... keeps the draft and adds no history', (await n('page_history')) === 0 && (await db.query(`select 1 from page_drafts where section='top' and rev=2`)).rowCount === 1)
await db.query('drop trigger t_fail on site_strings_locales'); await db.query('drop function t_fail()')

// ---- publish
const v1 = edit(edit(base0, T, 'en', 'LIVE-ONE <b>&'), T, 'zh', '測試標題一')
await act(tw1, 'draft', { section: 'top', rev: 2, base: base0, data: v1 })
r = await act(tw1, 'publish', { section: 'top', rev: 3 })
check('publish works', r.status === 200 && r.json.state.draft === null && r.json.state.history.length === 1, r)
check('visitors see the new English title, shown as plain text', (await page()).includes('LIVE-ONE &lt;b&gt;&amp;'))
check('visitors see the new Chinese title', (await page(null, '', 'zh')).includes('測試標題一'))
const changed = (await db.query(`select count(*)::int n from site_strings_locales where text in ('LIVE-ONE <b>&','測試標題一')`)).rows[0].n
check('only the two edited texts changed', changed === 2)
check('the draft of another section is still there', (await db.query(`select 1 from page_drafts where section='end'`)).rowCount === 1)

// ---- undo keeps newer drafts and all history
r = await act(tw1, 'draft', { section: 'top', rev: 0, base: v1, data: edit(v1, L, 'en', 'NEWER-DRAFT') })
const h1 = (await db.query('select id, before::text b, after::text a from page_history order by id')).rows
r = await act(tw1, 'undo', { section: 'top', history: h1[0].id })
check('undo works', r.status === 200, r)
check('undo restores every live text exactly as it was', (await digest()) === original)
check('undo keeps the newer draft', r.json?.state?.draft?.data?.texts?.[L]?.en === 'NEWER-DRAFT', r.json)
const h2 = (await db.query('select id, before::text b, after::text a from page_history order by id')).rows
check('undo adds history and leaves older history untouched', h2.length === 2 && JSON.stringify(h2[0]) === JSON.stringify(h1[0]))
r = await act(tw2, 'undo', { section: 'top', history: h1[0].id }); check('undo is refused when someone else acted first', r.status === 409, r)
r = await act(tw1, 'publish', { section: 'top', rev: 1 })
check('a draft based on an older website version asks first', r.status === 409 && r.json.reason === 'live', r)
r = await act(tw1, 'undo', { section: 'top', history: h2[1].id })
check('the undone version can be brought back', r.status === 200 && (await page()).includes('LIVE-ONE'), r)
const h3 = (await db.query('select max(id) id from page_history')).rows[0].id
await act(tw1, 'undo', { section: 'top', history: h3 })
check('... and undone again, back to the original', (await digest()) === original)

// ---- locked things and bad input
const rowId = async (k) => (await db.query('select id from site_strings where key=$1 and tenant_id=2', [k])).rows[0].id
r = await call(TW, 'PATCH', `/api/site-strings/${await rowId(T)}?locale=en`, { cookie: tw1, body: { text: 'BYPASS' } }); check('About text cannot be changed around the editor', r.status === 403, r)
r = await call(TW, 'PATCH', `/api/site-strings/${await rowId('pages.about.sections.3.n')}?locale=en`, { cookie: tw1, body: { text: '99' } }); check('number badges are locked for editors', r.status === 403, r)
const homeId = await rowId('hero.titleA')
r = await call(TW, 'PATCH', `/api/site-strings/${homeId}?locale=en`, { cookie: tw1, body: { text: 'Better' } }); check('Home text can still be edited as today', r.status === 200, r)
r = await act(tw1, 'draft', { section: 'top', rev: 1, base: base0, data: { texts: { 'hero.titleA': { en: 'x' } } } }); check('a request with missing texts is refused', r.status === 400, r)
r = await act(tw1, 'draft', { section: 's4', rev: 0, base: base0, data: base0 }); check('texts of another section are refused', r.status === 400, r)

// ---- photo
const FK = [...(await db.query(`select key from site_strings where tenant_id=2 and (key ~ '^pages.about.sections.3.(h|ps)' or key ~ '^pages.about.photo')`)).rows.map((x) => x.key)]
const f0 = { ...(await live(FK)), photo: (await db.query('select about_photo_id p from site_images where tenant_id=2')).rows[0]?.p ?? null }
const media = (await db.query('select id, filename from media where tenant_id=2 limit 1')).rows[0]
const otherPhoto = f0.photo === media.id ? null : media.id
const images0 = JSON.stringify((await db.query('select header_logo_id, favicon_id, share_image_id from site_images')).rows)
r = await act(tw1, 'draft', { section: 's4', rev: 0, base: f0, data: { ...f0, photo: 999999 } }); check('a photo that does not exist is refused', r.status === 400, r)
await act(tw1, 'draft', { section: 's4', rev: 0, base: f0, data: { ...f0, photo: otherPhoto } })
r = await act(tw1, 'publish', { section: 's4', rev: 1 }); check('a photo change can be published', r.status === 200 && r.json.state.live.photo === otherPhoto, r)
r = await act(tw1, 'undo', { section: 's4', history: r.json?.state?.history?.[0]?.id }); check('... and undone', r.status === 200 && r.json.state.live.photo === f0.photo, r)
check('logo, browser icon and share picture are untouched', JSON.stringify((await db.query('select header_logo_id, favicon_id, share_image_id from site_images')).rows) === images0)

// ---- new projects hidden, colours locked
const mk = async (cookie, body) => call(TW, 'POST', '/api/work?depth=0', { cookie, body: { title: 'ZZ test', sub: ['web'], slug: `zz-${Math.random().toString(36).slice(2)}`, tenant: 2, ...body } })
r = await mk(tw1, { accent: '#123456' }); const p1 = r.json?.doc
check('a new project starts hidden', p1?.draft === true, r)
check('an editor cannot set card colours', p1 && p1.accent !== '#123456', p1?.accent)
const old = (await db.query(`select id, accent, accent_alt, tint, draft from work where slug='m-interior-design'`)).rows[0]
r = await call(TW, 'PATCH', `/api/work/${old.id}?locale=en`, { cookie: tw1, body: { client: 'M. Interior Design', accent: '#000000' } })
const now = (await db.query(`select id, accent, accent_alt, tint, draft from work where id=$1`, [old.id])).rows[0]
check('existing project keeps its colours and stays visible', r.status === 200 && JSON.stringify(now) === JSON.stringify(old), now)
r = await call(TW, 'POST', '/api/tools?depth=0', { cookie: tw1, body: { title: 'ZZ tool', summary: 'x', slug: `zz-${Date.now()}`, tenant: 2 } }); check('a new tool starts hidden', r.json?.doc?.draft === true, r)
r.json?.doc && (await call(TW, 'DELETE', `/api/tools/${r.json.doc.id}`, { cookie: tw1 })); p1 && (await call(TW, 'DELETE', `/api/work/${p1.id}`, { cookie: tw1 }))

await db.query('delete from page_drafts'); await db.query('delete from page_history')
check('all live texts are the same as before the tests', (await digest()) === original)
await db.end()
console.log(`\n${ok} passed, ${bad} failed`)
process.exit(bad ? 1 : 0)
