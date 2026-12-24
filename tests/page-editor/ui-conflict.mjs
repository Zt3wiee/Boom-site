/** Two editors at once, in Chrome, on the test copy. Usage: node tests/page-editor/ui-conflict.mjs <folder for pictures> */
import { chromium } from '@playwright/test'
const O = 'http://tw.localhost:3001'; let ok = 0, bad = 0
const check = (n, p, i = '') => { p ? ok++ : bad++; console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${p ? '' : '  ' + String(i).slice(0, 300)}`) }
const b = await chromium.launch({ channel: 'chrome' })
const open = async (email) => {
  const c = await b.newContext({ viewport: { width: 1700, height: 1000 }, colorScheme: 'light' }); const p = await c.newPage(); p.setDefaultTimeout(15000)
  await p.goto(`${O}/admin/login`)
  await p.evaluate((d) => fetch('/api/users/login', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) }), { email, password: process.env.TEST_PASSWORD })
  await p.goto(`${O}/admin/page-text/about?section=end`); await p.locator('.bse__bar').waitFor(); await p.waitForTimeout(1000)
  return { p, box: p.locator('[id="pages.about.cta|en"]'), btn: (n) => p.locator('.bse__bar').getByRole('button', { name: n, exact: true }) }
}
const [a, c] = await Promise.all([open('tw1@test.local'), open('tw2@test.local')])
const before = await a.box.inputValue()
// A publishes, while B has the old page open
await a.box.fill('From A'); await a.btn('Publish').click(); await a.btn('Yes, publish').click(); await a.p.getByText('Published. Visitors').waitFor()
await c.box.fill('From B'); await c.btn('Publish').click(); await c.btn('Yes, publish').click()
await c.p.getByText('The website changed after you started this draft').waitFor(); check('B is warned instead of overwriting A', (await c.box.inputValue()) === 'From B')
await c.p.getByRole('button', { name: 'Publish my version' }).click(); await c.p.getByText('Published. Visitors').waitFor(); check('B can choose to publish anyway', true)
// A still has the older page: undo must not run on a version A has not seen
await a.btn('Undo last publish').click(); await a.btn('Yes, put it back').click(); await a.p.getByText('Someone published this section after').waitFor(); check('A cannot undo B by accident', true)
await c.btn('Undo last publish').click(); await c.btn('Yes, put it back').click(); await c.p.getByText('Done. The previous').waitFor(); check('undo returns to A’s version, not further', (await c.box.inputValue()) === 'From A', await c.box.inputValue())
await a.p.reload(); await a.box.fill(before); await a.btn('Publish').click(); await a.btn('Yes, publish').click(); await a.p.getByText('Published. Visitors').waitFor(); check('original text is back', true)
await a.p.screenshot({ path: `${process.argv[2]}/8-wide.png` })
await b.close(); console.log(`\n${ok} passed, ${bad} failed`); process.exit(bad ? 1 : 0)
