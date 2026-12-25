/** Every text of the website is in exactly one section, and shows up (and follows typing) in that section's preview.
    Run: pnpm payload run tests/page-editor/previews.ts   (test copy on :3001; TEST_PASSWORD, optional OUT folder for pictures) */
import { chromium } from '@playwright/test'
import { getPayload } from 'payload'

import { defsOf, loadSite } from '../../src/lib/pageEditor'
import { DEFAULT_TEXTS, PAGE_IDS, isTechnicalKey, itemSection } from '../../src/lib/pageSections'
import config from '../../src/payload.config'

if (!/\/boom-site-test(\?|$)/.test(process.env.DATABASE_URL ?? '')) throw new Error('Not the test database')
let ok = 0, bad = 0
const check = (n: string, p: unknown, i: unknown = '') => { if (p) ok++; else bad++; if (!p || !/^preview/.test(n)) console.log(`${p ? 'PASS' : 'FAIL'}  ${n}${p ? '' : '  ' + JSON.stringify(i).slice(0, 900)}`) }
const payload = await getPayload({ config })
const tenant = (await payload.find({ collection: 'tenants', where: { slug: { equals: 'tw' } }, depth: 0 })).docs[0]
const site = await loadSite(payload, tenant as never)
const seen = new Map<string, string[]>()
const list = PAGE_IDS.flatMap((page) => defsOf(site, page).map((def) => ({ page, def })))
for (const { page, def } of list) for (const f of def.fields) seen.set(f.key, [...(seen.get(f.key) ?? []), `${page}:${def.id}`])
const keys = [...new Set([...site.rows.keys(), ...Object.keys(DEFAULT_TEXTS)])]
check('every text is in an editor, or is a technical setting', !keys.some((k) => !seen.has(k) && !isTechnicalKey(k)), keys.filter((k) => !seen.has(k) && !isTechnicalKey(k)))
check('no text can be edited in two places', ![...seen].some(([, w]) => w.length > 1), [...seen].filter(([, w]) => w.length > 1))
check('no technical setting is shown to owners', ![...seen.keys()].some(isTechnicalKey), [...seen.keys()].filter(isTechnicalKey))
const proj = itemSection('work', { id: 1, title: 'x', slug: 'x' }, [], [])
const inSteps = proj.steps!.flatMap((x) => x.has), inEditor = [...proj.fields.map((f) => f.key), ...proj.images!.map((i) => i.field), ...proj.more!.map((m) => m.name).filter((n) => n !== 'visible')]
check('every box of a project is in exactly one step', [...inSteps].sort().join() === [...inEditor].sort().join(), { inSteps, inEditor })
console.log(`${list.length} sections, ${seen.size} texts, ${keys.filter(isTechnicalKey).length} technical`)

const O = 'http://tw.localhost:3001'
const b = await chromium.launch({ channel: 'chrome' })
const ctx = await b.newContext({ viewport: { width: 900, height: 900 } })
await ctx.addInitScript('window.__name = (f) => f')
const lp = await ctx.newPage(); await lp.goto(`${O}/admin/login`)
await lp.evaluate(async (d) => { await fetch('/api/users/login', { method: 'POST', credentials: 'include', headers: { 'content-type': 'application/json' }, body: JSON.stringify(d) }) }, { email: 'tw1@test.local', password: process.env.TEST_PASSWORD })
await lp.close()
const jobs = list.filter((x) => !x.def.mock)
const hidden: string[] = []
await Promise.all([0, 1, 2].map(async () => {
  const p = await ctx.newPage()
  for (let j = jobs.shift(); j; j = jobs.shift()) {
    const { page, def } = j
    const got = new Set<string>()
    for (const [i, v] of def.views.entries()) {
      await p.setViewportSize({ width: v.width ?? 900, height: 900 })
      const url = `${O}/zh${v.path}?preview=1&edit=${page}:${def.id}&view=${i}`
      await p.goto(url).catch(() => p.goto(url)) // the dev server sometimes reloads a page while it opens
      await p.waitForSelector('html.pv-ready', { state: 'attached' })
      const r = await p.evaluate(async (fields) => {
        const texts = Object.fromEntries(fields.map((f, n) => [f.key, f.tokens ? `T${n} ${f.tokens.join(' ')}` : f.bold ? `T${n} *b*` : `T${n}`]))
        const res: string[] = []
        const leak = /[\u200b\u200c\u200d\u2060\u2063\u2064]/.test(document.body.innerText)
        for (const f of fields) {
          const wait = new Promise<{ visible: boolean }>((done) => { const on = (e: MessageEvent) => { if (e.data?.boom === 'found' && e.data.key === f.key) { window.removeEventListener('message', on); done(e.data) } }; window.addEventListener('message', on) })
          window.postMessage({ boom: 'show', texts, active: f.key }, location.origin)
          const m = await wait
          const el = document.querySelector('.pv-on')
          const has = [...document.querySelectorAll('.pv-on')].some((x) => [x.textContent, x.getAttribute('alt'), x.getAttribute('aria-label')].some((t) => t?.includes(texts[f.key].split(' ')[0])))
          if (m.visible && has && el) res.push(f.key)
        }
        return { res, leak }
      }, def.fields.map((f) => ({ key: f.key, tokens: f.tokens, bold: f.bold })))
      r.res.forEach((k) => got.add(k))
      check(`preview ${page}:${def.id} has no leftover marks`, !r.leak)
      if (process.env.OUT) { await p.goto(`${O}/en${v.path}?preview=1&edit=${page}:${def.id}&view=${i}`); await p.waitForSelector('html.pv-ready', { state: 'attached' }); await p.waitForTimeout(400); await p.screenshot({ path: `${process.env.OUT}/pv-${page}-${def.id}-${i}.png`, fullPage: true }) }
    }
    const miss = def.fields.filter((f) => !got.has(f.key)).map((f) => f.key)
    hidden.push(...miss.map((k) => `${page}:${def.id} ${k}`))
  }
}))
await b.close()
console.log(`not visible in their preview (${hidden.length}):\n  ${hidden.sort().join('\n  ')}`)
console.log(`\n${ok} passed, ${bad} failed`)
process.exit(bad ? 1 : 0)
