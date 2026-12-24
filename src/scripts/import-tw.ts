/* Import the Taiwan site's content from the original Astro project into the `tw` tenant.

   Dry run (default, writes nothing):   pnpm payload run src/scripts/import-tw.ts
   Apply:                               pnpm payload run src/scripts/import-tw.ts -- --apply
   Also overwrite site text:            ... --apply --overwrite-text

   Safe to re-run: documents are matched on (tenant, slug); existing ones are skipped, never duplicated.
   The source folder is only ever read. */
import fs from 'node:fs'
import path from 'node:path'
import { pathToFileURL } from 'node:url'
import { getPayload } from 'payload'
import { parse as parseYaml } from 'yaml'

import config from '../payload.config'
import { syncSiteStrings } from '../lib/siteStringsSync'
import { STATION_OF, stationConflict } from '../lib/stations'

const SRC = process.env.TW_SOURCE ?? 'D:/Taiwan-website-file/TW_BOOM Business Design Inc/boom-site'
const APPLY = process.argv.includes('--apply')
const OVERWRITE_TEXT = process.argv.includes('--overwrite-text')
const LOCALES = ['en', 'zh'] as const
type Loc = (typeof LOCALES)[number]

const PLACEHOLDERS = ['this one is yours to write', '暫時內容', '暂时内容', 'Placeholder']

type Entry = { fm: Record<string, any>; body: string }
const read = (col: string, loc: Loc, slug: string): Entry | null => {
  const f = path.join(SRC, 'src/content', col, loc, `${slug}.md`)
  if (!fs.existsSync(f)) return null
  const m = fs.readFileSync(f, 'utf8').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/)
  if (!m) return null
  return { fm: parseYaml(m[1]) ?? {}, body: m[2].trim() }
}
const filled = (v: unknown) => typeof v === 'string' && v.trim().length > 0
const isPlaceholder = (s: string) => PLACEHOLDERS.some((p) => s.includes(p))

/** Why an entry is not finished in a given language ([] = finished). */
function workProblems(e: Entry | null): string[] {
  if (!e) return ['file missing']
  const p: string[] = []
  const f = e.fm
  if (f.draft !== false) p.push('draft')
  for (const k of ['title', 'client', 'summary']) if (!filled(f[k])) p.push(`no ${k}`)
  if (!filled(f.date)) p.push('no date')
  const beats = ['arrived', 'real', 'made', 'outcome']
  const missing = beats.filter((k) => !filled(f[k]))
  const hasBody = e.body.length > 0 && !isPlaceholder(e.body)
  if (missing.length && !hasBody) p.push(e.body && isPlaceholder(e.body) ? 'story is placeholder text' : `story missing (${missing.join(', ')})`)
  return p
}
function toolProblems(e: Entry | null): string[] {
  if (!e) return ['file missing']
  const p: string[] = []
  if (e.fm.draft) p.push('draft')
  if (e.fm.pending) p.push('marked pending')
  if (!e.body || isPlaceholder(e.body)) p.push('body is placeholder text')
  if (!filled(e.fm.title) || !filled(e.fm.summary)) p.push('no title/summary')
  return p
}

const slugsOf = (col: string) => fs.readdirSync(path.join(SRC, 'src/content', col, 'en')).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3))

const out: string[] = []
const log = (s = '') => { out.push(s); console.log(s) }

const payload = await getPayload({ config })
log(`${APPLY ? 'APPLY' : 'DRY RUN'} — source: ${SRC}\n`)

/* ---- tenant ---- */
const tenants = await payload.find({ collection: 'tenants', where: { slug: { equals: 'tw' } }, limit: 1, depth: 0 })
const tw = tenants.docs[0]
if (!tw) { log('✗ tenant "tw" not found — run the seed first'); process.exit(1) }
const twLocales = [...(tw.siteLocales ?? [])].sort().join(',')
log(`Tenant: ${tw.name} (id ${tw.id}, ${tw.domain}) — languages: ${twLocales} ${twLocales === 'en,zh' ? '✓' : '✗ expected en,zh'}`)

/* ---- media refs ---- */
const mediaExists = (ref: string) => fs.existsSync(path.join(SRC, 'public', ref.replace(/^\//, ''))) || fs.existsSync(path.join(SRC, ref.replace(/^\//, '')))

/* ---- work ---- */
/* Every project is imported. It goes live only if the source says draft:false AND its English
   version is complete; everything else is imported as a hidden draft for the team to finish. */
log('\n── WORK ─────────────────────────────')
const uploadId = async (ref: string | undefined) => {
  if (!ref) return undefined
  if (!mediaExists(ref)) throw new Error(`image not found: ${ref}`)
  const file = path.join(SRC, 'public', ref.replace(/^\//, ''))
  const name = path.basename(file)
  const found = await payload.find({ collection: 'media', where: { and: [{ filename: { equals: name } }, { tenant: { equals: tw.id } }] }, limit: 1, depth: 0 })
  if (found.docs[0]) return found.docs[0].id
  const doc = await payload.create({ collection: 'media', data: { alt: name, tenant: tw.id } as any, filePath: file })
  return doc.id
}
const clean = <T extends Record<string, unknown>>(o: T) => Object.fromEntries(Object.entries(o).filter(([, v]) => filled(v))) as Partial<T>
let created = { work: 0, tools: 0 }, existing = { work: 0, tools: 0 }
const stats = { live: 0, draft: 0, problems: [] as string[] }
const allWork = slugsOf('work')
for (const slug of allWork) {
  const en = read('work', 'en', slug), zh = read('work', 'zh', slug)
  if (!en) { stats.problems.push(`${slug}: no English file`); continue }
  const subs: string[] = en.fm.sub ?? []
  const bad = subs.filter((k) => !(k in STATION_OF))
  if (!subs.length || bad.length || stationConflict(subs)) { stats.problems.push(`${slug}: invalid services ${JSON.stringify(subs)}`); continue }
  const live = workProblems(en).length === 0
  const imgs = [en.fm.cover, ...(en.fm.gallery ?? [])].filter(Boolean) as string[]
  const miss = imgs.filter((i) => !mediaExists(i))
  if (miss.length) { stats.problems.push(`${slug}: missing images ${miss.join(', ')}`); continue }
  const zhNote = !zh ? 'no zh file' : workProblems(zh).filter((x) => x !== 'draft').join('; ')
  live ? stats.live++ : stats.draft++
  const dup = await payload.find({ collection: 'work', where: { and: [{ slug: { equals: slug } }, { tenant: { equals: tw.id } }] }, limit: 1, depth: 0 })
  if (dup.docs[0]) { existing.work++; log(`   = ${slug}: already imported`); continue }
  log(`   + ${slug}: ${live ? 'PUBLISHED' : 'draft'} · images ${imgs.length} · zh: ${zhNote || 'complete'}`)
  if (!APPLY) continue
  const f = en.fm
  const doc = await payload.create({
    collection: 'work',
    locale: 'en',
    data: {
      tenant: tw.id, slug, title: f.title, sub: f.sub, draft: !live, featured: !!f.featured,
      ...clean({ client: f.client, liveUrl: f.liveUrl, date: f.date, summary: f.summary, accent: f.accent, accentAlt: f.accentAlt, tint: f.tint }),
      story: clean({ arrived: f.arrived, real: f.real, made: f.made, outcome: f.outcome }),
      cover: await uploadId(f.cover),
      gallery: await Promise.all((f.gallery ?? []).map(async (g: string) => ({ image: await uploadId(g) }))),
    } as any,
  })
  if (zh) {
    const z = zh.fm
    await payload.update({
      collection: 'work', id: doc.id, locale: 'zh',
      data: { ...clean({ title: z.title, summary: z.summary }), story: clean({ arrived: z.arrived, real: z.real, made: z.made, outcome: z.outcome }) } as any,
    })
  }
  created.work++
}
log(`Projects: ${allWork.length} · would be live ${stats.live} · drafts ${stats.draft} · problems ${stats.problems.length}`)
stats.problems.forEach((p) => log(`   ✗ ${p}`))

/* ---- tools ---- */
log('\n── TOOLS ────────────────────────────')
const toolSlugs = slugsOf('tools')
let toolReady = 0
for (const slug of toolSlugs) {
  const en = read('tools', 'en', slug), zh = read('tools', 'zh', slug)
  const p = [...toolProblems(en).map((x) => `en: ${x}`), ...toolProblems(zh).map((x) => `zh: ${x}`)]
  if (p.length) { log(`   skipped ${slug}: ${p.join('; ')}`); continue }
  toolReady++
  // (finished tools would be created here, same pattern as work; none qualify today)
  log(`   ${slug}: finished — importer for tools body is added when the first one qualifies`)
}
log(`Found ${toolSlugs.length} tools · finished: ${toolReady}`)

/* ---- site text ---- */
log('\n── SITE TEXT (ui.ts) ────────────────')
const mod = await import(pathToFileURL(path.join(SRC, 'src/i18n/ui.ts')).href)
const ui = JSON.parse(JSON.stringify(mod.ui)) as Record<Loc, any>
const paths = (o: any, pre = ''): string[] =>
  o && typeof o === 'object' ? Object.entries(o).flatMap(([k, v]) => paths(v, `${pre}${pre ? '.' : ''}${k}`)) : [pre]
const pe = new Set(paths(ui.en)), pz = new Set(paths(ui.zh))
const onlyEn = [...pe].filter((k) => !pz.has(k)), onlyZh = [...pz].filter((k) => !pe.has(k))
const empties = (o: any) => paths(o).filter((k) => k.split('.').reduce((a: any, c) => a?.[c], o) === '').length
log(`Keys: en ${pe.size} · zh ${pz.size} · only-in-en ${onlyEn.length} · only-in-zh ${onlyZh.length} ${onlyEn.length + onlyZh.length ? '✗' : '✓'}`)
onlyEn.slice(0, 10).forEach((k) => log(`   en only: ${k}`)); onlyZh.slice(0, 10).forEach((k) => log(`   zh only: ${k}`))
log(`Empty strings: en ${empties(ui.en)} · zh ${empties(ui.zh)}`)
const sr = await syncSiteStrings(payload, tw.id, ui, { apply: APPLY, overwrite: OVERWRITE_TEXT })
log(`Site strings for tw: ${sr.keys} keys · ${APPLY ? '' : 'would '}create ${sr.created} · ${APPLY ? '' : 'would '}update ${sr.updated} · already present ${sr.skipped}`)

log(`\nSummary: work created ${created.work}, already present ${existing.work}; tools created ${created.tools}`)
if (!APPLY) log('Nothing was written (dry run).')
fs.writeFileSync(path.join(process.env.IMPORT_REPORT_DIR ?? '.', 'import-tw-report.txt'), out.join('\n'))
process.exit(0)
