/** Draft, publish and undo for every section of every page, and for projects and tools. TEST database and :3001 only.
    Run: TEST_PASSWORD=… node tests/page-editor/pages.mjs   (after seed.ts) */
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
const check = (name, pass, info = '') => { pass ? ok++ : bad++; console.log(`${pass ? 'PASS' : 'FAIL'}  ${name}${pass ? '' : '  ' + JSON.stringify(info).slice(0, 500)}`) }
const call = (host, method, path, { cookie, body, raw, type } = {}) => new Promise((res, rej) => {
  const data = raw ?? (body ? JSON.stringify(body) : undefined)
  const r = http.request({ host: '127.0.0.1', port: 3001, method, path, headers: { host: `${host}:3001`, ...(cookie ? { cookie } : {}), ...(data ? { 'content-type': type ?? 'application/json', 'content-length': Buffer.byteLength(data) } : {}) } }, (m) => {
    let t = ''; m.setEncoding('utf8'); m.on('data', (c) => (t += c)); m.on('end', () => { let j; try { j = JSON.parse(t) } catch { /* html */ } res({ status: m.statusCode, text: t, json: j }) })
  }); r.on('error', rej); r.end(data)
})
const TW = 'tw.localhost', KH = 'kh.localhost'
const login = async (host, email) => { const r = await call(host, 'POST', '/api/users/login', { body: { email, password: process.env.TEST_PASSWORD } }); return r.json?.token ? `payload-token=${r.json.token}` : null }
const [tw1, kh1, sup] = await Promise.all([login(TW, 'tw1@test.local'), login(KH, 'kh1@test.local'), login(TW, 'super@test.local')])
const act = (cookie, action, page, section, body = {}, host = TW) => call(host, 'POST', `/api/page-editor/${action}`, { cookie, body: { tenant: 2, page, section, ...body } })
const see = async (path, cookie) => (await call(TW, 'GET', path, { cookie })).text
const one = async (q, v) => (await db.query(q, v)).rows[0]
const DIGESTS = {
  texts: `select md5(string_agg(row(s.id,s.key,s.page,s.section,s."order",l._locale,l.text)::text,'|' order by s.id,l._locale)) h from site_strings s left join site_strings_locales l on l._parent_id=s.id`,
  projects: `select md5(string_agg(row(w.slug,w.client,w.date,w.cover_id,w.draft,w.live_url,w.featured,w.accent,w.accent_alt,w.tint,l._locale,l.title,l.summary,l.story_arrived,l.story_real,l.story_made,l.story_outcome,l.body,(select string_agg(value::text,',' order by "order") from work_sub x where x.parent_id=w.id),(select string_agg(image_id::text,',' order by _order) from work_gallery g where g._parent_id=w.id))::text,'|' order by w.id,l._locale)) h from work w join work_locales l on l._parent_id=w.id`,
  pictures: `select md5(string_agg(row(header_logo_id,about_photo_id,favicon_id,share_image_id)::text,'|' order by id)) h from site_images`,
  accounts: `select md5(string_agg(row(u.id,u.email,(select string_agg(value::text,',') from users_roles r where r.parent_id=u.id),(select string_agg(tenant_id::text,',') from users_tenants t where t._parent_id=u.id))::text,'|' order by u.id)) h from users u`,
}
const digest = async () => { const o = {}; for (const [k, q] of Object.entries(DIGESTS)) o[k] = (await one(q)).h; return JSON.stringify(o) }
await db.query('delete from page_drafts'); await db.query('delete from page_history')
const start = await digest()
const copy = structuredClone

/* ---- every word section: draft, look, publish, look, undo. One text per section, chosen to be visible where possible. */
const S = {
  home: { hero: ['hero.titleA', ''], belief: ['belief.title', ''], how: ['how.lead', ''], belt: ['belt.lede', ''], work: ['work.lede', ''], why: ['why.lede', ''], who: ['who.title', ''] },
  services: { top: ['pages.services.title', '/services'], st1: ['pages.services.stations.0.more', '/services'], st2: ['pages.services.stations.1.services.0.t', '/services'], st3: ['pages.services.stations.2.services.1.d', '/services'], st4: ['pages.services.stations.3.more', '/services'], words: ['pages.services.basisMonthly', '/services'], end: ['pages.services.ctaLabel', '/services'] },
  work: { top: ['pages.work.title', '/work'], filter: ['pages.catsAll', '/work'], names: ['subs.web.t', '/work'], labels: ['pages.cs.scroll', '/work/m-interior-design'], end: ['pages.work.cta', '/work'] },
  tools: { top: ['pages.tools.title', '/tools'], labels: ['pages.tools.kindTool', null], end: ['pages.tools.cta', '/tools'] },
  header: { menu: ['nav.0.label', '/services'], side: ['rail.hero', ''] },
  footer: { invite: ['footer.sub', '/about'], form: ['footer.fSend', '/work'], taipei: ['footer.colTaipei', ''], pp: ['footer.pp.0.d', ''], social: ['footer.legal', '/tools'] },
  shared: { search: ['siteTitle', ''] },
}
const part = process.argv[2] // 'sections', 'items', or nothing for both
if (part !== 'items') for (const [page, secs] of Object.entries(S)) {
  const wrong = []
  await Promise.all(Object.entries(secs).map(async ([id, [key, path]], n) => {
    const t = (l) => `ZZ${page}${id}${l}${n}`
    const need = (p, i) => p || wrong.push([id, i])
    const s0 = (await act(tw1, 'discard', page, id, { rev: 0 })).json?.state
    if (!s0?.live) return need(false, 'cannot open')
    const data = copy(s0.live); data.texts[key] = { en: t('en'), zh: t('zh') }
    let r = await act(tw1, 'draft', page, id, { rev: 0, base: s0.live, data }); need(r.status === 200, r.json)
    if (path !== null) {
      need(!(await see(`/en${path}`)).includes(t('en')), 'draft visible to visitors')
      need(!(await see(`/en${path}?preview=1`)).includes(t('en')), 'draft visible to visitors with the preview address')
      need((await see(`/zh${path}?preview=1`, tw1)).includes(t('zh')), 'not in preview')
    }
    r = await act(tw1, 'publish', page, id, { rev: 1 }); need(r.status === 200, r.json)
    if (path !== null) need((await see(`/en${path}`)).includes(t('en')) && (await see(`/zh${path}`)).includes(t('zh')), 'not on the website after publishing')
    r = await act(tw1, 'undo', page, id, { history: r.json?.state?.history?.[0]?.id }); need(r.status === 200, r.json)
  }))
  check(`${page}: all ${Object.keys(secs).length} sections draft, preview, publish and undo`, !wrong.length, wrong)
}
check('after all those undos everything is exactly as before', (await digest()) === start)

if (part === 'sections') { await db.query('delete from page_drafts'); await db.query('delete from page_history'); await db.end(); console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0) }

/* ---- special texts */
const open = async (page, id, cookie = tw1) => (await act(cookie, 'discard', page, id, { rev: 0 })).json.state
const pub = async (page, id, change) => { const s = await open(page, id); const data = copy(s.live); change(data); const d = await act(tw1, 'draft', page, id, { rev: 0, base: s.live, data }); return d.status === 200 ? act(tw1, 'publish', page, id, { rev: 1 }) : d }
const undo = async (page, id) => { const s = await open(page, id); return act(tw1, 'undo', page, id, { history: s.history[0]?.id }) }
const refuse = async (name, page, id, change) => { const r = await pub(page, id, change); check(`refused: ${name}`, r.status === 400, r.json); const d = (await one('select rev from page_drafts where page=$1 and section=$2', [page, id]))?.rev; d && (await act(tw1, 'discard', page, id, { rev: d })) }
let r = await pub('home', 'how', (d) => { d.texts['how.p3'].en = 'One <script>x</script> & *strong* word' })
check('the bold word stays bold, and other code is shown as plain text', (await see('/en')).includes('One &lt;script&gt;x&lt;/script&gt; &amp; <b>strong</b> word'), r.json)
check('the editor shows it back with stars', (await open('home', 'how')).live.texts['how.p3'].en === 'One <script>x</script> & *strong* word')
await undo('home', 'how'); check('... and undo restores the original bold text', (await digest()) === start)
await refuse('a missing star', 'home', 'how', (d) => { d.texts['how.p3'].en = 'no bold *here' })
await refuse('a price with letters', 'services', 'st2', (d) => { d.texts['pages.services.stations.1.services.0.tiers.0.p'].en = 'about 50k' })
await refuse('an empty price', 'services', 'st2', (d) => { d.texts['pages.services.stations.1.services.0.tiers.0.p'].en = '' })
await refuse('{c} removed', 'work', 'filter', (d) => { d.texts['pages.work.clientNote'].en = 'Everything' })
await refuse('a wrong link', 'footer', 'pp', (d) => { d.texts['footer.pp.0.href'].en = 'www.example' })
await refuse('a dangerous link', 'footer', 'social', (d) => { d.texts['footer.social.0.href'].en = 'javascript:alert(1)' })
await refuse('a wrong email', 'footer', 'invite', (d) => { d.texts['footer.email'].en = 'hi at boom' })
r = await pub('services', 'st2', (d) => { d.texts['pages.services.stations.1.services.0.tiers.0.p'].en = '51,000' })
check('one price box changes both languages', (await see('/en/services')).includes('51,000') && (await see('/zh/services')).includes('51,000'), r.json)
await undo('services', 'st2')

/* ---- client quotes */
check('client quotes are off for visitors', !(await see('/en')).includes('id="voices"') && !(await see('/zh')).includes('id="voices"'))
r = await pub('home', 'voices', (d) => { d.texts['voices.show'].en = 'on' })
check('the switch shows them in both languages', (await see('/en')).includes('id="voices"') && (await see('/zh')).includes('id="voices"'), r.json)
await undo('home', 'voices'); check('... and undo hides them again', !(await see('/en')).includes('id="voices"'))
r = await pub('work', 'labels', (d) => { d.texts['pages.cs.fYear'] = { en: 'ZZyear', zh: 'ZZ年' } })
check('the word “Year” on project pages can be changed', (await see('/en/work/m-interior-design')).includes('<dt>ZZyear</dt>') && (await see('/zh/work/m-interior-design')).includes('<dt>ZZ年</dt>'), r.json)
await undo('work', 'labels'); check('... and undone', (await see('/zh/work/m-interior-design')).includes('<dt>年份</dt>'))
check('the new texts have exactly one row each', (await one(`select count(*)::int n, count(distinct key)::int k from site_strings where key in ('voices.show','pages.cs.fClient','pages.cs.fYear','pages.cs.fWork','pages.cs.fStation')`)).n === (await one(`select count(distinct key)::int k from site_strings where key in ('voices.show','pages.cs.fClient','pages.cs.fYear','pages.cs.fWork','pages.cs.fStation')`)).k)
await db.query(`delete from site_strings where key in ('voices.show','pages.cs.fClient','pages.cs.fYear','pages.cs.fWork','pages.cs.fStation')`)
check('all texts are as before', (await digest()) === start)

/* ---- pictures */
const pic = (await one('select id, url, filename from media where tenant_id=2 limit 1'))
r = await pub('header', 'menu', (d) => { d.images.headerLogo = pic.id }); check('a new logo can be published', (await see('/en/about')).includes('mk mk-img'), r.json)
r = await call(TW, 'DELETE', `/api/media/${pic.id}`, { cookie: tw1 }); check('a picture that is in use cannot be deleted', r.status === 409 && /logo/.test(r.text), r)
await undo('header', 'menu'); check('undo brings the original logo back', !(await see('/en/about')).includes('mk mk-img'))
r = await pub('shared', 'search', (d) => { d.images.favicon = pic.id; d.images.shareImage = pic.id }); const head = await see('/en'); check('tab icon and share picture can be published', /rel="icon"/.test(head) && /og:image/.test(head), r.json); await undo('shared', 'search')
check('pictures are as before', JSON.parse(await digest()).pictures === JSON.parse(start).pictures || (await one('select header_logo_id h, favicon_id f, share_image_id s from site_images where tenant_id=2')).h === null)

/* ---- projects */
const work = await one(`select id from work where slug='m-interior-design'`), hid = await one(`select id, slug from work where draft and cover_id is null order by id limit 1`), W = `item-${work.id}`, H = `item-${hid.id}`
const body = { root: { type: 'root', format: '', indent: 0, version: 1, direction: 'ltr', children: [{ type: 'paragraph', format: '', indent: 0, version: 1, direction: 'ltr', textFormat: 0, textStyle: '', children: [{ type: 'text', text: 'ZZwriteup', format: 0, style: '', mode: 'normal', detail: 0, version: 1 }] }] } }
let s = await open('work', W), d = copy(s.live)
d.texts.title.zh = 'ZZ中文名'; d.texts['story.real'].en = 'ZZreal'; d.images.cover = pic.id; Object.assign(d.more, { client: 'ZZclient', date: '2019', gallery: [pic.id, pic.id], liveUrl: 'https://example.com/zz', 'body.en': body })
r = await act(tw1, 'draft', 'work', W, { rev: 0, base: s.live, data: d }); check('a project draft can be saved', r.status === 200, r.json)
const P = '/work/m-interior-design'
check('visitors do not see it', !/ZZ/.test(await see(`/en${P}`)) && !/ZZ/.test(await see(`/zh${P}?preview=1`)))
let h = await see(`/en${P}?preview=1`, tw1); check('preview shows words, client, year, pictures and write-up', ['ZZreal', 'ZZclient', '2019', 'ZZwriteup', 'example.com/zz', encodeURI(pic.filename)].every((x) => h.includes(x)) && (await see(`/zh${P}?preview=1`, tw1)).includes('ZZ中文名'))
r = await act(tw1, 'publish', 'work', W, { rev: 1 }); h = await see(`/en${P}`); check('... and so does the website after publishing', r.status === 200 && ['ZZreal', 'ZZclient', '2019', 'ZZwriteup', 'example.com/zz', encodeURI(pic.filename)].every((x) => h.includes(x)) && (await see(`/zh${P}`)).includes('ZZ中文名'), r.json)
r = await call(TW, 'DELETE', `/api/media/${pic.id}`, { cookie: tw1 }); check('a project’s picture cannot be deleted by accident', r.status === 409 && /project/.test(r.text), r)
await undo('work', W); check('undo restores the whole project exactly', JSON.parse(await digest()).projects === JSON.parse(start).projects)
await refuse('services from two stations', 'work', W, (x) => { x.more.sub = ['web', 'naming'] })
await refuse('no service', 'work', W, (x) => { x.more.sub = [] })
await refuse('an empty name', 'work', W, (x) => { x.texts.title.en = '' })
await refuse('a wrong year', 'work', W, (x) => { x.more.date = 'last year' })
check('a hidden project gives “not found” to visitors', (await call(TW, 'GET', `/en/work/${hid.slug}`)).status === 404)
check('... also with the preview address', (await call(TW, 'GET', `/en/work/${hid.slug}?preview=1&item=work:${hid.id}`)).status === 404)
check('... but an editor can preview it', (await call(TW, 'GET', `/en/work/${hid.slug}?preview=1&item=work:${hid.id}`, { cookie: tw1 })).status === 200)
check('... and a Cambodia account cannot', (await call(TW, 'GET', `/en/work/${hid.slug}?preview=1&item=work:${hid.id}`, { cookie: kh1 })).status === 404)
r = await act(tw1, 'visibility', 'work', H, { visible: true }); check('the Shown switch shows a project', r.status === 200 && (await call(TW, 'GET', `/en/work/${hid.slug}`)).status === 200, r.json)
await undo('work', H); check('... and it can be undone', (await call(TW, 'GET', `/en/work/${hid.slug}`)).status === 404 && JSON.parse(await digest()).projects === JSON.parse(start).projects)
s = await open('work', H); await act(tw1, 'draft', 'work', H, { rev: 0, base: s.live, data: { ...s.live, more: { ...s.live.more, client: 'ZZ' } } })
r = await act(tw1, 'visibility', 'work', H, { visible: true }); check('the switch does not touch a project that has a draft', r.status === 409, r.json); await act(tw1, 'discard', 'work', H, { rev: 1 })

/* ---- adding, deleting, permissions */
r = await act(tw1, 'create', 'work', undefined, { title: 'ZZ New Project', service: 'web' }); const nw = await one('select * from work where id=$1', [r.json?.id ?? 0])
check('an owner can add a project; it starts hidden with a clean web address', nw?.draft === true && nw.slug === 'zz-new-project' && nw.tenant_id === 2, r.json)
check('... and it can be opened and published', (await pub('work', `item-${nw?.id}`, (x) => { x.more.visible = true; x.texts.title.zh = 'ZZ新' })).status === 200 && (await see('/zh/work')).includes('ZZ新'))
r = await act(tw1, 'create', 'tools', undefined, { title: 'ZZ Tool', summary: 'ZZ summary' }); const nt = r.json?.id; const T = `item-${nt}`
check('an owner can add a tool; it starts hidden', r.status === 200 && !(await see('/en/tools')).includes('ZZ Tool'), r.json)
r = await pub('tools', T, (x) => { x.more.visible = true; x.more.station = 'design'; x.more['body.en'] = body; x.texts.title.zh = 'ZZ工具' }); check('a new Chinese name also needs a Chinese summary', r.status === 400 && /summary/i.test(r.text), r.json)
await act(tw1, 'discard', 'tools', T, { rev: 1 })
r = await pub('tools', T, (x) => { x.more.visible = true; x.more.station = 'design'; x.more['body.en'] = body; x.texts.title.zh = 'ZZ工具'; x.texts.summary.zh = 'ZZ摘要' })
check('a tool can be published, with its own page', (await see('/zh/tools')).includes('ZZ摘要') && (await see('/en/tools/zz-tool')).includes('ZZwriteup'), r.json)
await undo('tools', T); check('... and undone (hidden again, first translation removed)', (await one(`select count(*)::int n from tools_locales where _parent_id=$1`, [nt])).n === 1 && !(await see('/en/tools')).includes('ZZ Tool'))
for (const [who, c] of [['an owner', tw1], ['a visitor', null]]) for (const [coll, id] of [['work', nw?.id], ['tools', nt]]) {
  const a = await call(TW, 'DELETE', `/api/${coll}/${id}`, { cookie: c }), b = await call(TW, 'PATCH', `/api/${coll}/${id}`, { cookie: c, body: { title: 'BYPASS', accent: '#000000' } }), e = await call(TW, 'POST', `/api/${coll}`, { cookie: c, body: { title: 'x', tenant: 2 } })
  check(`${who} cannot delete ${coll}, or change it around the editor`, [a, b, e].every((x) => x.status === 403), [a.status, b.status, e.status])
}
for (const [page, id] of [['work', W], ['tools', T], ['home', 'hero'], ['footer', 'pp']]) {
  const x = await act(kh1, 'draft', page, id, { rev: 0 }, KH), y = await act(kh1, 'draft', page, id, { rev: 0, tenant: 3 }, KH)
  check(`a Cambodia account cannot open Taiwan’s ${page} ${id}`, x.status === 403 && y.status === 404, [x.status, y.status])
}
check('a Cambodia account cannot add a Taiwan project', (await act(kh1, 'create', 'work', undefined, { title: 'x', service: 'web' }, KH)).status === 403)
const rowId = async (k) => (await one('select id from site_strings where key=$1 and tenant_id=2', [k])).id
for (const k of ['nav.0.href', 'pages.services.stations.0.key', 'footer.email', 'hero.titleA']) { r = await call(TW, 'PATCH', `/api/site-strings/${await rowId(k)}?locale=en`, { cookie: tw1, body: { text: 'BYPASS' } }); check(`an owner cannot change ${k} around the editor`, r.status === 403, r) }
r = await call(TW, 'PATCH', `/api/site-images/${(await one('select id from site_images where tenant_id=2')).id}`, { cookie: tw1, body: { favicon: pic.id } }); check('pictures cannot be changed around the editor', (await one('select favicon_id f from site_images where tenant_id=2')).f === null, r)
for (const [coll, id] of [['work', nw?.id], ['tools', nt]]) check(`a super admin can delete ${coll}`, (await call(TW, 'DELETE', `/api/${coll}/${id}`, { cookie: sup })).status === 200)
await db.query('delete from page_drafts'); await db.query('delete from page_history')
check('in the end every text, project, picture and account is as before', (await digest()) === start, [start, await digest()])
await db.end()
console.log(`\n${ok} passed, ${bad} failed`)
process.exit(bad ? 1 : 0)
