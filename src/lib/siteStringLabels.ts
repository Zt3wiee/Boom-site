/** Plain-English names for site strings, derived from the key (nothing is stored, so no data changes).
    e.g. `pages.about.sections.3.ps.1` -> group "Section 4 — The founder", label "Paragraph 2". */

export type Labeled = { group: string; label: string; rank: number }

const LEAF: Record<string, string> = {
  eyebrow: 'Small heading',
  title: 'Title',
  lede: 'Intro paragraph',
  cta: 'Closing line above the contact button',
  photoAlt: 'Photo description (read aloud by screen readers)',
  photoCap: 'Photo caption',
  photoZoom: 'Photo button: "See it larger"',
  photoClose: 'Photo button: "Close"',
  h: 'Heading',
  n: 'Number badge',
}

const prettify = (s: string) => s.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase())

/** `headings` maps section index -> its English heading, so groups read "Section 2 — Who this works for". */
export function labelFor(key: string, headings: Map<number, string> = new Map()): Labeled {
  const parts = key.split('.')
  const sec = parts.indexOf('sections')
  if (sec >= 0 && /^\d+$/.test(parts[sec + 1] ?? '')) {
    const n = Number(parts[sec + 1])
    const heading = headings.get(n)
    const group = `Section ${n + 1}${heading ? ` — ${heading}` : ''}`
    const leaf = parts[sec + 2]
    if (leaf === 'ps') {
      const m = Number(parts[sec + 3])
      return { group, label: `Paragraph ${m + 1}`, rank: 1000 + n * 100 + 10 + m }
    }
    return { group, label: LEAF[leaf] ?? prettify(leaf), rank: 1000 + n * 100 + (leaf === 'h' ? 0 : 1) }
  }
  const leaf = parts[parts.length - 1]
  const label = LEAF[leaf] ?? prettify(leaf)
  if (leaf === 'eyebrow') return { group: 'Top of the page', label, rank: 10 }
  if (leaf === 'title') return { group: 'Top of the page', label, rank: 20 }
  if (leaf === 'lede') return { group: 'Top of the page', label, rank: 30 }
  if (leaf === 'photoCap') return { group: 'Photo', label, rank: 40 }
  if (leaf === 'photoAlt') return { group: 'Photo', label, rank: 50 }
  if (leaf === 'photoZoom') return { group: 'Photo', label, rank: 9100 }
  if (leaf === 'photoClose') return { group: 'Photo', label, rank: 9200 }
  if (leaf === 'cta') return { group: 'End of the page', label, rank: 9000 }
  return { group: parts.length > 3 ? prettify(parts[parts.length - 2]) : 'Other', label, rank: 5000 }
}

/** Short one-line name for lists, e.g. "Section 4 · Paragraph 2". */
export function shortName(key: string, page?: string): string {
  const d = describe(page ?? 'about', key)
  const g = d.group.split(' — ')[0]
  return `${g} · ${d.label}`
}

/* ───────────── Page-aware naming (used by the page editor and the list) ───────────── */

export type Described = Labeled & { hide?: boolean }

/** Home page, in the order the sections appear on the site. `leaves` is the order inside a section. */
const HOME_SECTIONS: { id: string; name: string; leaves: string[] }[] = [
  { id: 'hero', name: 'Top of the page', leaves: ['eyebrowParts', 'eyebrowMark', 'titleA', 'titleB', 'sub', 'subBold', 'ctaPrimary', 'ctaSecondary', 'caption', 'scroll'] },
  { id: 'belief', name: 'What we believe', leaves: ['eyebrow', 'title', 'p1', 'p2', 'p3', 'term', 'payoff', 'more', 'moreHref'] },
  { id: 'how', name: 'How it works in practice', leaves: ['eyebrow', 'titleA', 'titleB', 'lead', 'p1', 'p2', 'p3', 'caption', 'filterLabel', 'filterBody'] },
  { id: 'belt', name: 'The four stations', leaves: ['eyebrow', 'titleA', 'titleB', 'lede', 'stations', 'more', 'moreHref'] },
  { id: 'work', name: 'Selected work', leaves: ['eyebrow', 'titleA', 'titleB', 'lede', 'note', 'viewAll', 'more', 'moreHref'] },
  { id: 'voices', name: 'What clients say', leaves: ['eyebrow', 'titleA', 'titleB', 'lede', 'nav', 'items', 'note'] },
  { id: 'why', name: 'Sixty-second quiz', leaves: ['eyebrow', 'titleA', 'titleB', 'lede', 'steps', 'dx', 'rx', 'resultLabel', 'resultFollow', 'more', 'moreHref', 'reset'] },
  { id: 'who', name: 'Who you actually get', leaves: ['eyebrow', 'title', 'lede', 'lede2', 'lede3', 'lede4', 'facts'] },
]

const HOME_LEAF: Record<string, string> = {
  eyebrow: 'Small heading', title: 'Title', titleA: 'Title — first line', titleB: 'Title — second line', lede: 'Intro paragraph',
  lede2: 'Paragraph 2', lede3: 'Paragraph 3', lede4: 'Paragraph 4', p1: 'Paragraph 1', p2: 'Paragraph 2', p3: 'Paragraph 3',
  more: 'Link text', moreHref: 'Link address (keep as is unless the page moves)', caption: 'Caption', note: 'Note',
  term: 'Highlighted sentence', payoff: 'Closing line', lead: 'Lead sentence',
  sub: 'Subtitle', subBold: 'Subtitle — bold word', ctaPrimary: 'Main button', ctaSecondary: 'Second button', scroll: 'Scroll hint',
  eyebrowMark: 'Small heading — mark', filterLabel: 'Side note — label', filterBody: 'Side note — text',
  viewAll: 'Button: all work', nav: 'Quote picker label', resultLabel: 'Result heading', resultFollow: 'Result — closing sentence', reset: 'Button: start over',
}

/** Names, order and grouping for every text of a page. `en` maps key -> English text (used to name quiz answers
    and About section headings). */
export function describe(page: string, key: string, en: Map<string, string> = new Map()): Described {
  if (page === 'home') return describeHome(key, en)
  if (page === 'services') return describeServices(key, en)
  if (page === 'tools') return describeTools(key)
  if (page === 'work') return describeWork(key)
  const headings = new Map<number, string>()
  for (const [k, v] of en) {
    const m = k.match(/\.sections\.(\d+)\.h$/)
    if (m) headings.set(Number(m[1]), v)
  }
  const base = labelFor(key, headings)
  if (page === 'about') {
    // The photo sits inside the section whose number badge is "04" on the website: show its words there, after the heading.
    const k = key.match(/photo(Cap|Alt)$/)
    const idx = aboutPhotoSection(en)
    if (k && idx >= 0) {
      return { ...labelFor(`pages.about.sections.${idx}.h`, headings), label: k[1] === 'Cap' ? 'Photo caption' : 'Photo description (read aloud by screen readers)', rank: 1000 + idx * 100 + (k[1] === 'Cap' ? 2 : 3) }
    }
    if (/photo(Zoom|Close)$/.test(key)) return { ...base, group: 'Photo viewer buttons (when the photo is opened larger)' }
  }
  return { ...base }
}

/** Index of the About section that shows the photo (its number badge is "04" in the site code). -1 when unknown. */
export function aboutPhotoSection(en: Map<string, string>): number {
  for (const [k, v] of en) {
    const m = k.match(/\.sections\.(\d+)\.n$/)
    if (m && v.trim() === '04') return Number(m[1])
  }
  return -1
}

/** Where the About photo slot sits in the editor: same group and rank logic as the texts around it. */
export function aboutPhotoSlot(en: Map<string, string>): { group: string; rank: number } | null {
  const idx = aboutPhotoSection(en)
  if (idx < 0) return null
  const headings = new Map<number, string>()
  for (const [k, v] of en) {
    const m = k.match(/\.sections\.(\d+)\.h$/)
    if (m) headings.set(Number(m[1]), v)
  }
  return { group: labelFor(`pages.about.sections.${idx}.h`, headings).group, rank: 1000 + idx * 100 + 1 }
}

function describeHome(key: string, en: Map<string, string>): Described {
  const parts = key.split('.')
  const top = parts[0]
  const si = HOME_SECTIONS.findIndex((s) => s.id === top)

  if (top === 'subs') {
    if (parts[2] === 's') return { group: 'Service names', label: key, rank: 90000, hide: true } // station tag: technical
    return { group: 'Service names (Work page filters and project tags)', label: `Name of the “${parts[1]}” service`, rank: 90000 }
  }
  if (top === 'ba' || top === 'play') {
    return { group: 'Not shown on the website at the moment', label: `${top === 'ba' ? 'Before and after' : 'Element library'} — ${HOME_LEAF[parts[1]] ?? prettify(parts[1])}`, rank: 99000 }
  }
  if (si < 0) return { group: 'Other', label: prettify(parts[parts.length - 1]), rank: 98000 }

  const sec = HOME_SECTIONS[si]
  const group = si === 0 ? sec.name : `Section ${si} — ${sec.name}`
  const leaf = parts[1]
  const li = sec.leaves.indexOf(leaf)
  const base = si * 1000 + (li >= 0 ? li : 99) * 20

  if (leaf === 'eyebrowParts') return { group, label: `Small heading — part ${Number(parts[2]) + 1}`, rank: base + Number(parts[2]) }
  if (leaf === 'stations') {
    const n = Number(parts[2]); const f = parts[3]
    if (f === 'key') return { group, label: key, rank: base, hide: true } // technical id
    const what = f === 'a' ? 'Name' : f === 'b' ? 'Step name' : 'Description'
    return { group, label: `Station ${n + 1} — ${what}`, rank: base + n * 4 + ['a', 'b', 'd'].indexOf(f) }
  }
  if (leaf === 'items') {
    const n = Number(parts[2]); const f = parts[3]
    const what = ({ q: 'the quote', t: 'translation', name: 'person’s name', role: 'role and company' } as Record<string, string>)[f] ?? prettify(f)
    return { group, label: `Quote ${n + 1} — ${what}`, rank: base + n * 5 + ['q', 't', 'name', 'role'].indexOf(f) }
  }
  if (leaf === 'facts') {
    const n = Number(parts[2]); const f = parts[3]
    return { group, label: `Fact ${n + 1} — ${f === 'k' ? 'label' : 'value'}`, rank: base + n * 2 + (f === 'k' ? 0 : 1) }
  }
  if (top === 'why' && leaf === 'steps') {
    const n = Number(parts[2])
    if (parts[3] === 'q') return { group, label: `Question ${n + 1}`, rank: base + n * 10 }
    return { group, label: `Question ${n + 1} — answer ${Number(parts[4]) + 1}`, rank: base + n * 10 + 1 + Number(parts[4]) }
  }
  if (top === 'why' && leaf === 'dx') {
    const a = Number(parts[2]); const b = Number(parts[3])
    const q1 = en.get(`why.steps.0.opts.${a}`); const q3 = en.get(`why.steps.2.opts.${b}`)
    return { group, label: `Result, first sentence — if answer 1 is “${q1 ?? a + 1}” and answer 3 is “${q3 ?? b + 1}”`, rank: base + a * 3 + b }
  }
  if (top === 'why' && leaf === 'rx') {
    const a = Number(parts[2])
    const q2 = en.get(`why.steps.1.opts.${a}`)
    return { group, label: `Result, second sentence — if answer 2 is “${q2 ?? a + 1}”`, rank: base + a }
  }
  return { group, label: HOME_LEAF[leaf] ?? prettify(leaf), rank: base }
}

/* ───────────── Services page ───────────── */

const SVC_TOP: Record<string, { label: string; rank: number }> = {
  eyebrow: { label: 'Small heading', rank: 10 },
  title: { label: 'Title', rank: 20 },
  lede: { label: 'Intro paragraph', rank: 30 },
  note: { label: 'Note under the intro (about prices)', rank: 40 },
}
const SVC_PRICE: Record<string, string> = {
  from_: 'Word before a price (“from”)', currency: 'Currency sign', perMonth: 'After a monthly price (“/ month”)',
  basisScoped: 'Tag: price depends on the job', basisMonthly: 'Tag: monthly price', basisProject: 'Tag: price per project',
}

function describeServices(key: string, en: Map<string, string>): Described {
  const parts = key.split('.') // pages.services.<...>
  const rest = parts.slice(2)
  const leaf = rest[0]
  if (SVC_TOP[leaf]) return { group: 'Top of the page', ...SVC_TOP[leaf] }
  if (leaf === 'ctaLabel') return { group: 'End of the page', label: 'Closing line above the contact button', rank: 9000 }
  if (SVC_PRICE[leaf]) return { group: 'Words used around prices', label: SVC_PRICE[leaf], rank: 9500 + Object.keys(SVC_PRICE).indexOf(leaf) }
  if (leaf === 'noteCta' || leaf === 'askFor') return { group: 'Not shown on the website at the moment', label: prettify(leaf), rank: 99000 }
  if (leaf === 'stations' && /^\d+$/.test(rest[1] ?? '')) {
    const k = Number(rest[1])
    const id = en.get(`pages.services.stations.${k}.key`) ?? ''
    const name = id ? id.charAt(0).toUpperCase() + id.slice(1) : ''
    const stGroup = `Station ${k + 1}${name ? ` — ${name}` : ''}`
    const base = 1000 + k * 1000
    const f = rest[2]
    if (f === 'key') return { group: stGroup, label: key, rank: base, hide: true } // technical id
    if (f === 'n') return { group: stGroup, label: 'Number badge', rank: base + 1 }
    if (f === 'more') return { group: stGroup, label: 'Description of this station', rank: base + 2 }
    if (f === 'services' && /^\d+$/.test(rest[3] ?? '')) {
      const si = Number(rest[3])
      const title = en.get(`pages.services.stations.${k}.services.${si}.t`)
      const group = `${stGroup} › Service ${si + 1}${title ? ` — ${title}` : ''}`
      const sb = base + 10 + si * 50
      const g = rest[4]
      if (g === 'basis') return { group, label: key, rank: sb, hide: true } // technical: how the price is charged
      if (g === 't') return { group, label: 'Service name', rank: sb }
      if (g === 'd') return { group, label: 'Description', rank: sb + 1 }
      if (g === 'tiers' && /^\d+$/.test(rest[5] ?? '')) {
        const ti = Number(rest[5])
        const what = ({ t: 'name', d: 'description', p: 'price (numbers only)' } as Record<string, string>)[rest[6]] ?? prettify(rest[6] ?? '')
        return { group, label: `Option ${ti + 1} — ${what}`, rank: sb + 2 + ti * 3 + ['t', 'd', 'p'].indexOf(rest[6]) }
      }
    }
  }
  return { group: 'Other', label: prettify(parts[parts.length - 1]), rank: 98000 }
}

/* ───────────── Tools page (the words around the cards; the tools themselves are edited in Tools) ───────────── */

function describeTools(key: string): Described {
  const leaf = key.split('.').pop() ?? ''
  const t: Record<string, Described> = {
    eyebrow: { group: 'Top of the page', label: 'Small heading', rank: 10 },
    title: { group: 'Top of the page', label: 'Title', rank: 20 },
    lede: { group: 'Top of the page', label: 'Intro paragraph', rank: 30 },
    kindTool: { group: 'Small labels on the cards', label: 'Badge for a Tool', rank: 100 },
    kindNote: { group: 'Small labels on the cards', label: 'Badge for a Note', rank: 101 },
    wip: { group: 'Small labels on the cards', label: 'Tag: write-up coming', rank: 102 },
    empty: { group: 'When there are no tools yet', label: 'Message shown instead of the cards', rank: 200 },
    cta: { group: 'End of the page', label: 'Closing line above the contact button', rank: 9000 },
    wipLong: { group: 'Inside each tool’s own page', label: 'Message when its write-up is still coming', rank: 300 },
    back: { group: 'Inside each tool’s own page', label: 'Link back to the list', rank: 301 },
  }
  return t[leaf] ?? { group: 'Other', label: prettify(leaf), rank: 98000 }
}

/* ───────────── Work page (the words around the project cards; the projects themselves are edited in Projects) ───────────── */

function describeWork(key: string): Described {
  const leaf = key.split('.').pop() ?? ''
  const t: Record<string, Described> = {
    eyebrow: { group: 'Top of the page', label: 'Small heading', rank: 10 },
    title: { group: 'Top of the page', label: 'Title', rank: 20 },
    lede: { group: 'Top of the page', label: 'Intro paragraph', rank: 30 },
    filterLabel: { group: 'Filter buttons', label: 'Name of the filter (read aloud by screen readers)', rank: 100 },
    clientNote: { group: 'When a visitor picks one client', label: 'Line shown above the cards (keep {c}: it becomes the client’s name)', rank: 200 },
    clientClear: { group: 'When a visitor picks one client', label: 'Button: show all work', rank: 201 },
    svcLink: { group: 'End of the page', label: 'Link to the Services page', rank: 8000 },
    cta: { group: 'End of the page', label: 'Closing line above the contact button', rank: 9000 },
  }
  return t[leaf] ?? { group: 'Other', label: prettify(leaf), rank: 98000 }
}
