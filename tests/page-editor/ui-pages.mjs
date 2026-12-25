/** Uses every page editor like an owner would, in Chrome, on the test copy. Usage: node tests/page-editor/ui-pages.mjs <folder for pictures> */
import { chromium } from '@playwright/test'
const out = process.argv[2], O = 'http://tw.localhost:3001'
let ok = 0, bad = 0
const check = (n, p, i = '') => { p ? ok++ : bad++; console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${p ? '' : '  ' + String(i).slice(0, 400)}`) }
const b = await chromium.launch({ channel: 'chrome' })
const session = async (email) => {
  const ctx = await b.newContext({ viewport: { width: 1440, height: 950 }, colorScheme: 'light' })
  const lp = await ctx.newPage(); await lp.goto(`${O}/admin/login`)
  check(`login ${email}`, await lp.evaluate(async (d) => (await fetch('/api/users/login', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) })).ok, { email, password: process.env.TEST_PASSWORD }))
  await lp.close(); return ctx
}
const visitor = async (path) => { const c = await b.newContext(); const v = await c.newPage(); const r = await v.goto(`${O}${path}`); const t = await r.text(); await c.close(); return t }
const errs = []
const watch = async (ctx) => { const p = await ctx.newPage(); p.setDefaultTimeout(15000); p.on('pageerror', (e) => errs.push(`${p.url()} ${e.message}`)); p.on('console', (m) => m.type() === 'error' && errs.push(`${p.url()} ${m.text()}`)); p.on('dialog', (d) => d.accept()); return p }
const ctx = await session('tw1@test.local')
const over = (p) => p.evaluate(() => document.documentElement.scrollWidth - innerWidth)
const bar = (p) => p.locator('.bse__bar'), btn = (p, n) => bar(p).getByRole('button', { name: n, exact: true })
const publish = async (p) => { await btn(p, 'Publish').click(); await btn(p, 'Yes, publish').click(); await p.getByText('Published. Visitors').waitFor() }
const undo = async (p) => { await btn(p, 'Undo last publish').click(); await btn(p, 'Yes, put it back').click(); await p.getByText('Done. The previous').waitFor() }

const lookAt = async () => { // every page opens, fits, and shows its preview
  const p = await watch(ctx)
  for (const [page, wait] of [['home', '#hero'], ['services', '#services'], ['work?section=top', '#work'], ['tools?section=top', '#tools'], ['header', 'body > header'], ['footer', '#talk'], ['shared', null]]) {
    await p.goto(`${O}/admin/page-text/${page}`); const name = page.split('?')[0]
    if (wait) await p.frameLocator('.bse iframe').locator(wait).first().waitFor(); else await p.getByText('Google result').waitFor()
    await p.waitForTimeout(700); await p.screenshot({ path: `${out}/p-${name}.png` })
    check(`${name} opens and fits`, (await over(p)) <= 0 && (await btn(p, 'Publish').isDisabled()))
  }
  for (const w of [1024, 420]) { await p.setViewportSize({ width: w, height: 900 }); for (const x of ['home?section=why', 'services?section=st3', 'work', 'work?section=item-26', '']) { await p.goto(`${O}/admin${x && `/page-text/${x}`}`); await p.locator('.bse, .bdash').first().waitFor(); await p.waitForTimeout(400); const o = await over(p); check(`no sideways scrolling: ${x || 'dashboard'} at ${w}px`, o <= 0, o); if (w === 420) await p.screenshot({ path: `${out}/m-${x.replace(/\W/g, '') || 'dashboard'}.png` }) } }
  await p.close()
}
const words = async () => { // typing, prices, switch, warnings
  const p = await watch(ctx)
  await p.goto(`${O}/admin/page-text/services?section=st2`)
  const f = p.frameLocator('.bse iframe'), price = p.locator('[id="pages.services.stations.1.services.0.tiers.0.p|en"]')
  await f.locator('#design .tier b [data-k]').first().click(); await p.waitForTimeout(300)
  check('clicking a price in the preview opens its box', await p.evaluate(() => /\.p\|en$|currency/.test(document.activeElement.id)), await p.evaluate(() => document.activeElement.id))
  await price.fill('fifty'); await btn(p, 'Publish').click(); check('a wrong price is explained', /must be a number/.test(await bar(p).innerText()), await bar(p).innerText()); await p.screenshot({ path: `${out}/w-price.png` })
  await price.fill('55,000'); await f.getByText('55,000').waitFor(); await publish(p)
  check('new price is on both languages', (await visitor('/en/services')).includes('55,000') && (await visitor('/zh/services')).includes('55,000')); await undo(p)
  await p.goto(`${O}/admin/page-text/home?section=voices`); await f.locator('#voices').waitFor()
  check('all four quotes are in the preview', (await f.locator('.voice:visible').count()) === 4, await f.locator('.voice:visible').count())
  await p.screenshot({ path: `${out}/w-quotes.png` })
  await p.goto(`${O}/admin/page-text/work?section=names`); await f.locator('#workGrid').waitFor(); await p.waitForTimeout(500); check('only words visitors see are listed first', (await p.locator('[id="subs.web.t|en"]').isVisible()) && !(await p.locator('[id="subs.research.t|en"]').count()) && /Used by 1 project on your website and 4 hidden projects/.test(await p.locator('.bse__fields').innerText()), await p.locator('.bse__fields').innerText()); await p.screenshot({ path: `${out}/w-names.png` })
  await p.getByRole('button', { name: /Show 1[34] words visitors/ }).click(); check('the other words open with one click', (await p.locator('[id^="subs."][id$="|en"]').count()) === 15 && /No project uses it yet/.test(await p.locator('.bse__fields').innerText())); await p.locator('[id="subs.research.t|en"]').focus(); await p.getByText('No project on your website uses this service yet').waitFor(); check('a word missing from the preview is explained', true); await p.screenshot({ path: `${out}/w-small.png` })
  check('small words has its own tab with five parts', (await p.locator('.bse__secs.is-small button').count()) === 5)
  await p.goto(`${O}/admin/page-text/header`); await f.locator('header .mk').waitFor()
  await p.locator('[id="nav.0.label|en"]').fill('Our work'); await f.locator('header').getByText('Our work').waitFor(); check('the header preview follows typing', true)
  await btn(p, 'Save draft').click(); await p.getByText('Draft saved. Visitors').waitFor()
  await p.goto(`${O}/admin`); await p.getByText('Header: Logo and menu').waitFor(); check('the dashboard lists the draft', true); await p.screenshot({ path: `${out}/d-dashboard.png` })
  const menu = await p.locator('nav').first().innerText(); check('the menu shows pages, not technical screens', /Header/.test(menu) && !/Website text|Website images|Projects|Users|Tenants/.test(menu), menu)
  await p.getByRole('link', { name: 'Open draft' }).first().click(); await btn(p, 'Remove draft').click(); await btn(p, 'Yes, remove draft').click(); await p.getByText('Draft removed').waitFor()
  await p.close()
}
const items = async () => { // a project from start to finish
  const p = await watch(ctx), f = p.frameLocator('.bse iframe')
  await p.goto(`${O}/admin/page-text/work`); check('only projects on the website are listed first', (await p.locator('.boomwcard').count()) === 1 && (await p.locator('.boomwcard').innerText()).includes('Shown'), await p.locator('.boomwcard').count()); await p.screenshot({ path: `${out}/i-list0.png` })
  await p.getByRole('button', { name: /Show 39 hidden projects/ }).click(); check('all 40 are there after one click', (await p.locator('.boomwcard').count()) === 40, await p.locator('.boomwcard').count())
  await p.getByLabel('Find a hidden project').fill('wong'); check('a hidden project can be found', (await p.locator('.bse__hidden .boomwcard').count()) === 1); await p.getByLabel('Find a hidden project').fill('')
  check('two tabs: projects and small words', (await p.locator('.bse__secs a').allInnerTexts()).join('|') === 'Your projects|Small words (rarely changed)', await p.locator('.bse__secs').innerText()); await p.screenshot({ path: `${out}/i-list.png` })
  await p.getByRole('button', { name: 'Add a project' }).click(); await p.getByLabel('Project name').fill('QQ Tea House'); await p.getByLabel('Service').last().selectOption('identity'); await p.screenshot({ path: `${out}/i-add.png` })
  await p.getByRole('button', { name: 'Add and continue' }).click(); await p.waitForURL(/section=item-/); await f.locator('#case h1').waitFor()
  await p.locator('[id="title|en"]').fill('QQ Tea House Two'); await f.locator('#case h1', { hasText: 'Two' }).waitFor(); check('project preview follows typing', true)
  await p.locator('[id="title|zh"]').fill('QQ茶館')
  await p.locator('#more-client').fill('QQ Client')
  const rich = p.locator('.bse__rich [contenteditable=true]'); await rich.first().waitFor(); check('write-up box in both languages', (await rich.count()) === 2, await rich.count())
  await rich.first().click(); await p.keyboard.type('Written by the owner.'); await p.waitForTimeout(400)
  const steps = (await p.locator('.bse__step h2').allInnerTexts()).map((x) => x.replace(/\s+/g, ' ')); check('numbered steps, pictures first', /Cover/.test(steps[0]) && /More pictures/.test(steps[1]) && /Name/.test(steps[2]) && steps.length === 5, steps)
  await p.locator('.bse__steph').first().scrollIntoViewIfNeeded(); await p.screenshot({ path: `${out}/i-steps.png` })
  await p.getByRole('button', { name: 'Choose a picture' }).click(); check('choosing a cover shows the card preview', (await p.getByRole('button', { name: 'Its card' }).getAttribute('aria-pressed')) === 'true')
  await p.locator('.boompicgrid__item').first().click()
  await p.getByRole('button', { name: 'Add pictures' }).click(); check('adding pictures shows the project page preview', (await p.getByRole('button', { name: 'Its own page' }).getAttribute('aria-pressed')) === 'true')
  await p.locator('.boompicgrid__item').first().click(); await p.getByRole('button', { name: 'Add 1 picture' }).click()
  await p.getByRole('button', { name: 'Add pictures' }).click(); check('a picture already used is marked', await p.locator('.boompicgrid__item', { hasText: 'Already in this project' }).isDisabled())
  await p.getByRole('button', { name: 'Upload new pictures' }).click()
  const png = (await p.screenshot({ clip: { x: 0, y: 0, width: 160, height: 100 } }))
  await p.locator('.boommodal input[type=file]').setInputFiles([{ name: 'qq-one.png', mimeType: 'image/png', buffer: png }, { name: 'qq-broken.png', mimeType: 'image/png', buffer: Buffer.from('not a picture') }, { name: 'qq-two.png', mimeType: 'image/png', buffer: png }])
  await p.screenshot({ path: `${out}/i-upload.png` })
  const quiet = errs.length; await p.getByRole('button', { name: 'Upload and add 3 pictures' }).click(); await p.getByText('2 added. 1 could not be uploaded').waitFor(); errs.length = quiet
  check('several pictures upload at once, a broken file is explained', (await p.locator('.boomqueue').count()) === 1, await p.locator('.boommodal').innerText())
  await p.getByRole('button', { name: 'Remove qq-broken.png' }).click(); await p.getByRole('button', { name: 'Close', exact: true }).click()
  check('all three pictures are in the project, in order', (await p.locator('.bse__gal li').count()) === 3 && /qq-one/.test(await p.locator('.bse__gal img').nth(1).getAttribute('src')) && /qq-two/.test(await p.locator('.bse__gal img').nth(2).getAttribute('src')))
  await btn(p, 'Save draft').click(); await p.getByText('Draft saved. Visitors').waitFor(); await f.getByText('Written by the owner.').waitFor(); await f.getByText('QQ Client').waitFor(); check('saved settings and write-up appear in the preview', true)
  await p.waitForTimeout(600); await p.screenshot({ path: `${out}/i-project.png`, fullPage: true })
  const [tab] = await Promise.all([ctx.waitForEvent('page'), btn(p, 'Preview').click()]); await tab.getByText('Visitors can’t see them yet').waitFor(); check('a hidden project can be previewed on its real page', (await tab.locator('#case h1').textContent()) === 'QQ茶館', `${tab.url()} ${await tab.locator('#case h1').textContent()}`); await tab.close()
  check('visitors do not see it', !(await visitor('/en/work')).includes('QQ Tea'))
  await p.getByText('Show this project on the website').click(); await publish(p); check('after publishing they do', (await visitor('/zh/work')).includes('QQ茶館') && (await visitor('/en/work/qq-tea-house')).includes('Written by the owner.'))
  await p.goto(`${O}/admin/page-text/work`); const card = p.locator('.boomwcard', { hasText: 'QQ Tea House Two' }); await card.locator('.boomswitch').click(); await card.getByText('Hide it from visitors now?').waitFor(); await card.getByRole('button', { name: 'Yes, hide it' }).click(); await p.getByText('is now hidden. You can find it').waitFor(); check('a project that was hidden moves to the hidden list', (await card.count()) === 0); await p.getByRole('button', { name: /Show 40 hidden/ }).click(); check('and is found there', (await card.count()) === 1)
  check('the switch hides it again', !(await visitor('/en/work')).includes('QQ Tea'))
  await p.close()
}
const tidy = (p) => p.evaluate(async () => { const r = await (await fetch('/api/work?where[title][like]=QQ&limit=50&locale=en')).json(); for (const d of r.docs) await fetch(`/api/work/${d.id}`, { method: 'DELETE' }); const m = await (await fetch('/api/media?where[filename][like]=qq-&limit=50')).json(); for (const d of m.docs) await fetch(`/api/media/${d.id}`, { method: 'DELETE' }) })
const sup = await session('super@test.local'); const p = await watch(sup)
await p.goto(`${O}/admin`); await tidy(p)
await Promise.all([lookAt(), words(), items()])
await p.goto(`${O}/admin/page-text/work?section=item-26`); await p.getByRole('link', { name: 'Technical settings' }).click(); await p.waitForURL(/collections\/work\/26/); await p.locator('#field-title').waitFor(); check('a super admin can open the technical settings', true)
await tidy(p)
const o = await watch(ctx); const before = errs.length
await o.goto(`${O}/admin/collections/work/26`); check('an owner cannot', !(await o.locator('#field-title').count())); errs.length = before
check('no errors in the browser', errs.length === 0, errs.slice(0, 4).join(' | '))
await b.close(); console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0)
