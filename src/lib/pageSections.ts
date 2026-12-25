/** Every section of every page as the owner sees it, in website order. This one description drives the editor
    (labels, help, preview), the publish code (which texts belong to a section) and the locks (who may change what). */
import { describe } from './siteStringLabels'

export type Id = number | string
export type TextField = {
  key: string
  label: string
  hint?: string
  long?: boolean
  /** Heading shown above the first field of a group, e.g. "Quote 1". */
  group?: string
  /** One box for all languages (prices, phone numbers, links). */
  one?: boolean
  kind?: 'price' | 'url' | 'email' | 'switch'
  /** Words between * * are shown bold on the website. */
  bold?: boolean
  /** Placeholders the website fills in; they must stay in the text. */
  tokens?: string[]
  /** Why the words may be missing from the preview. */
  unseen?: string
  /** How many projects use this word. Words no visitor sees are folded away. */
  used?: { shown: number; hidden: number; group: string }
  required?: boolean
}
export type ImageField = { field: string; label: string; hint: string; original: string | null; selector?: string; library?: 'item' }
export type MoreField = { name: string; label: string; hint?: string; type: 'text' | 'year' | 'url' | 'switch' | 'services' | 'select' | 'gallery' | 'rich'; options?: { value: string; label: string; group?: string }[] }
/** One numbered step of a project's editor. `has` = the pictures, texts and settings in it, in order. */
export type Step = { title: string; hint?: string; art?: 'card' | 'inside'; has: string[] }
/** Where the section can be seen. `show` = the parts of the page to keep in the picture. */
export type View = { label: string; path: string; show: string[]; width?: number }
export type SectionDef = {
  id: string
  name: string
  what: string
  where: string
  use: string
  tip: string
  fields: TextField[]
  images?: ImageField[]
  more?: MoreField[]
  steps?: Step[]
  views: View[]
  /** 'browser' = drawn by the editor: browser tab, search result and shared link. */
  mock?: 'browser'
  note?: string
  link?: { text: string; label: string; href: string }
}

export type Texts = Record<string, Record<string, string | null>>
export type SectionValues = { texts: Texts; images?: Record<string, Id | null>; more?: Record<string, unknown> }

/** Position of the About section that shows the photo (first = 0). Fixed, so its number badge can never move the photo. */
export const FOUNDER_INDEX = 3
export const ABOUT_PHOTO = '/tw/jason-lecture.jpg'

/** Texts the website can use although no row exists yet; the row is made the first time they are published. */
export const DEFAULT_TEXTS: Record<string, Record<string, string>> = {
  'voices.show': { en: 'off', zh: 'off' },
  'pages.cs.fClient': { en: 'Client', zh: '客戶' },
  'pages.cs.fYear': { en: 'Year', zh: '年份' },
  'pages.cs.fWork': { en: 'Work', zh: '做了什麼' },
  'pages.cs.fStation': { en: 'Station', zh: '站別' },
}

/** Texts with one bold phrase: stored as <b>…</b>, edited as *…*. Everything else in them is plain text. */
export const BOLD_KEYS = ['how.p3']
export const boldToStars = (v: string) => v.replace(/<\/?b>/g, '*').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&')
export const starsToBold = (v: string) => v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\*([^*]+)\*/, '<b>$1</b>')

/** Settings and leftovers that are not content: ids, internal links, number badges, texts the website does not show. */
const TECHNICAL = [
  /\.key$/, /\.n$/, /\.basis$/, /\.moreHref$/, /^subs\.[^.]+\.s$/, /^nav\.\d+\.href$/, /^rail\.(play|beforeafter)$/,
  /^(ba|play)\./, /^work\.viewAll$/, /^pages\.(back|soon|cs\.zoom)$/, /^pages\.services\.(noteCta|askFor)$/,
]
export const isTechnicalKey = (key: string) => TECHNICAL.some((r) => r.test(key))

export const PAGE_META: Record<string, { title: string; name: string; note: string; menu?: string; intro: string; path: string }> = {
  home: { title: 'Home page', name: 'Home', note: 'The first page visitors see', intro: 'The first page visitors see.', path: '' },
  about: { title: 'About page', name: 'About', note: 'Your story', menu: 'Called “BOOM” in the menu', intro: 'Your story.', path: '/about' },
  services: { title: 'Services page', name: 'Services', note: 'What you offer, and prices', menu: 'Called “Design × Strategy” in the menu', intro: 'What you offer, and your prices.', path: '/services' },
  work: { title: 'Work page', name: 'Work', note: 'Your projects', intro: 'Your projects, and the words around them.', path: '/work' },
  tools: { title: 'Tools page', name: 'Tools', note: 'Tools and notes', menu: 'Not in the website menu yet', intro: 'Your tools and notes, and the words around them.', path: '/tools' },
  header: { title: 'Header', name: 'Header', note: 'Logo and menu', intro: 'The bar at the top of every page.', path: '' },
  footer: { title: 'Footer', name: 'Footer', note: 'Contact form and details', intro: 'The yellow area at the bottom of every page.', path: '' },
  shared: { title: 'Search and sharing', name: 'Search & sharing', note: 'Browser tab, Google, shared links', intro: 'What people see outside the website itself.', path: '' },
}
export const PAGE_IDS = Object.keys(PAGE_META)
/** Pages that also hold a list of items (projects, tools). */
export const ITEM_PAGES = { work: 'work', tools: 'tools' } as const
export type ItemPage = keyof typeof ITEM_PAGES
export const isItemPage = (p: string): p is ItemPage => p in ITEM_PAGES
export const itemId = (section: string) => section.match(/^item-(\d+)$/)?.[1] ?? null

/** Extra help or special handling for single texts, on top of the name from siteStringLabels. */
const FIELD: Record<string, Partial<TextField>> = {
  'hero.eyebrowMark': { label: 'Mark before the small heading', hint: 'One character, used on the Chinese page.' },
  'hero.sub': { label: 'Sentence under the headline', hint: 'The bold word below is added at the end.' },
  'hero.subBold': { label: 'Bold word at the end of that sentence' },
  'hero.ctaPrimary': { label: 'White button', hint: 'Takes visitors to your projects.' },
  'hero.ctaSecondary': { label: 'Black button', hint: 'Takes visitors to the contact form.' },
  'how.p3': { bold: true, hint: 'The word between * * is shown in bold. Keep both stars.' },
  'voices.show': { label: 'Show this section on the website', kind: 'switch', one: true, hint: 'Leave this off until the quotes below are real.' },
  'voices.nav': { hint: 'Not visible. Read aloud to blind visitors.' },
  'voices.note': { label: 'Note above the quotes', hint: 'Shown in red. Empty this box when your quotes are real.' },
  'pages.services.currency': { one: true },
  'pages.work.filterLabel': { label: 'Name of the filter', hint: 'Not visible. Read aloud to blind visitors.' },
  'pages.work.clientNote': { label: 'Line shown when a visitor picks one client', hint: '{c} becomes the client’s name.', tokens: ['{c}'] },
  'pages.catsAll': { label: 'First filter button', hint: 'Shows every project.' },
  'pages.empty': { label: 'Message when a filter has no projects' },
  'pages.cs.more': { label: 'Heading: one more project for this client', hint: '{c} becomes the client’s name.', tokens: ['{c}'] },
  'pages.cs.moreN': { label: 'Heading: several more projects', hint: '{n} becomes the number, {c} the client’s name.', tokens: ['{n}', '{c}'] },
  'pages.cs.back': { label: 'Link back to all projects' },
  'pages.cs.fClient': { label: 'Word above the client' },
  'pages.cs.fYear': { label: 'Word above the year' },
  'pages.cs.fWork': { label: 'Word above the services' },
  'pages.cs.fStation': { label: 'Word before the station' },
  'pages.cs.of': { label: 'Word between picture numbers', hint: 'As in “01 of 06”.' },
  'pages.cs.station': { label: 'Link to the Services page' },
  'pages.cs.scroll': { label: 'Link down to the story' },
  'pages.cs.arrived': { label: 'Story heading 1' },
  'pages.cs.real': { label: 'Story heading 2' },
  'pages.cs.made': { label: 'Story heading 3' },
  'pages.cs.outcome': { label: 'Story heading: the result' },
  'pages.cs.visit': { label: 'Link to the project’s live website' },
  'pages.cs.next': { label: 'Words before the next project' },
  'pages.cs.prev': { label: 'Button: previous picture', hint: 'Not visible. Read aloud to blind visitors.' },
  'pages.cs.next2': { label: 'Button: next picture', hint: 'Not visible. Read aloud to blind visitors.' },
  'pages.cs.gallery': { label: 'Name of the picture area', hint: 'Not visible. Read aloud to blind visitors.' },
  'pages.cs.close': { label: 'Button: close the large picture', hint: 'Not visible. Read aloud to blind visitors.' },
  'footer.eyebrow': { label: 'Small heading' },
  'footer.ask': { label: 'Large sentence', hint: 'Used on Home. Other pages have their own closing sentence.' },
  'footer.sub': { label: 'Text under the large sentence', long: true },
  'footer.email': { label: 'Email address', hint: 'Shown large. Changing it does not change where contact form messages are sent; your developer sets that.', kind: 'email', one: true },
  'footer.qLabel': { label: 'Question above the topic buttons' },
  'footer.fName': { label: 'Name box' },
  'footer.fEmail': { label: 'Email box' },
  'footer.fMsg': { label: 'Message box' },
  'footer.fSend': { label: 'Send button' },
  'footer.fSending': { label: 'While the message is being sent', hint: 'Shown for a moment after clicking the button.' },
  'footer.fSent': { label: 'After the message is sent', hint: 'Replaces the empty line under the button.' },
  'footer.fErr': { label: 'If sending fails', hint: 'Mention your email address here.' },
  'footer.colSite': { label: 'Heading above the page links', hint: 'The page links come from the menu in the Header.' },
  'footer.colTaipei': { label: 'Heading' },
  'footer.taipei.0': { label: 'Phone number', one: true },
  'footer.taipei.1': { label: 'Email address', one: true, kind: 'email' },
  'footer.line': { label: 'LINE name', one: true },
  'footer.lineHref': { label: 'LINE link', one: true, kind: 'url' },
  'footer.colPP': { label: 'Heading' },
  'footer.colSocial': { label: 'Heading' },
  'footer.legal': { label: 'Company name at the very bottom' },
  siteTitle: { label: 'Website title', hint: 'Shown in the browser tab and as the blue line on Google. About 60 characters.' },
  siteDescription: { label: 'Website description', hint: 'Shown under the title on Google and in shared links. About 150 characters.', long: true },
}
const RAIL: Record<string, string> = { hero: 'Top of the page', why: 'What we believe', how: 'In practice', what: 'Four stations', work: 'Selected work', voices: 'Client quotes', findwhy: 'Sixty-second quiz', who: 'Who you get', talk: 'Contact' }

function field(page: string, key: string, en: Map<string, string>): TextField {
  const d = describe(page, key, en)
  let { label } = d
  let group: string | undefined
  const m = label.match(/^((?:Station|Quote|Fact|Option|Question) \d+)(?: — (.+))?$/)
  if (m) { group = m[1]; label = m[2] ? m[2].charAt(0).toUpperCase() + m[2].slice(1) : 'The question' }
  if (/^why\.(dx|rx)\./.test(key)) { group = 'Answers visitors get'; label = label.replace(/^Result, /, '').replace(/^./, (c) => c.toUpperCase()) }
  if (d.group.includes(' › ')) group = d.group.split(' › ')[1].replace(/^Service \d+ — /, '') + (group ? ` · ${group}` : '')
  const f: TextField = { key, label, group, long: (en.get(key) ?? '').length > 70 }
  const more: [RegExp, Partial<TextField>][] = [
    [/\.tiers\.\d+\.p$/, { kind: 'price', one: true, label: 'Price in NT$', hint: 'Numbers only, for example 50,000. Used in both languages.' }],
    [/^footer\.pp\.\d+\.t$/, { label: 'Office name' }], [/^footer\.pp\.\d+\.d$/, { label: 'What this office does' }],
    [/^footer\.(pp|social)\.\d+\.href$/, { label: 'Link', kind: 'url', one: true }],
    [/^footer\.social\.\d+\.label$/, { label: 'Name', one: true }],
    [/^footer\.qOpts\.\d+$/, { label: `Topic button ${Number(key.split('.').pop()) + 1}` }],
    [/^nav\.\d+\.label$/, { label: `Menu name ${Number(key.split('.')[1]) + 1}`, hint: 'Also used in the footer. Where it links to stays the same.' }],
    [/^rail\./, { label: `Beside “${RAIL[key.split('.')[1]]}”` }],
    [/^subs\.([^.]+)\.t$/, { label: `Service: ${en.get(key) ?? ''}` }],
  ]
  for (const [r, p] of more) if (r.test(key)) Object.assign(f, p)
  const n = key.match(/^footer\.(pp|social)\.(\d+)\./)
  if (n) f.group = `${n[1] === 'pp' ? 'Office' : 'Link'} ${Number(n[2]) + 1}`
  return Object.assign(f, FIELD[key])
}

/** `en` maps every text key of the website to its English text; `ctx.project` is a visible project to show labels on. */
export function pageSections(page: string, en: Map<string, string>, ctx: { project?: string; tool?: string } = {}): SectionDef[] {
  const order = [...en.keys()]
  const pick = (test: RegExp | string[]) => {
    const keys = Array.isArray(test) ? test.filter((k) => en.has(k)) : order.filter((k) => test.test(k))
    const ranked = keys.filter((k) => !isTechnicalKey(k)).map((k, i) => ({ k, i, r: Array.isArray(test) ? i : describe(page, k, en).rank }))
    return ranked.sort((a, b) => a.r - b.r || a.i - b.i).map(({ k }) => field(page, k, en))
  }
  const at = (path: string, ...show: string[]): View[] => [{ label: 'Page', path, show }]
  const sec = (id: string, name: string, help: [string, string, string, string], fields: TextField[], views: View[], extra: Partial<SectionDef> = {}): SectionDef =>
    ({ id, name, what: help[0], where: help[1], use: help[2], tip: help[3], fields, views, ...extra })

  switch (page) {
    case 'home':
      return [
        sec('hero', 'Top of the page', ['The big welcome message.', 'The very top of Home, under the logo.', 'Tells visitors who you are in a few seconds.', 'A headline of 2 to 5 words and one short sentence.'], pick(/^hero\./), at('', '#hero')),
        sec('belief', 'What we believe', ['Your main idea, in a few paragraphs.', 'Home, just below the welcome message.', 'Explains why you work differently.', 'Short paragraphs of two or three sentences.'], pick(/^belief\./), at('', '#why')),
        sec('how', 'In practice', ['How your way of working looks in real life.', 'Home, after “What we believe”.', 'Shows clients what working with you is like.', 'Concrete examples rather than big words.'], pick(/^how\./), at('', '#how')),
        sec('belt', 'Four stations', ['Your four kinds of work.', 'Home, the row of four boxes.', 'Leads visitors to the right service.', 'A name and one or two sentences for each.'], pick(/^belt\./), at('', '#what'),
          { note: 'The four station names are also used on the Services and Work pages. Changing one here changes it everywhere.' }),
        sec('work', 'Selected work', ['The words around your chosen projects.', 'Home, above the project pictures.', 'Invites visitors to look at your projects.', 'A short title and one or two sentences.'], pick(/^work\./), at('', '#work'),
          { link: { text: 'The projects themselves are edited under Work.', label: 'Open your projects', href: '/admin/page-text/work' } }),
        sec('voices', 'Client quotes', ['What clients have said about you.', 'Home, after your selected projects.', 'Helps new clients trust you.', 'Real words from a real client, with their permission.'], pick(['voices.show', ...order.filter((k) => /^voices\./.test(k) && k !== 'voices.show').sort((a, b) => describe(page, a, en).rank - describe(page, b, en).rank)]), at('', '#voices')),
        sec('why', 'Sixty-second quiz', ['Three questions and a short personal answer.', 'Home, after the quotes.', 'Gets visitors thinking about their own business.', 'Short questions. Each answer is one plain sentence.'], pick(/^why\./), at('', '#findwhy'),
          { note: 'Visitors get two sentences: the first depends on questions 1 and 3, the second on question 2.' }),
        sec('who', 'Who you get', ['The people and facts behind your company.', 'The last part of Home.', 'Answers “who will I actually work with?”', 'Honest sentences, and facts that are up to date.'], pick(/^who\./), at('', '#who')),
      ]
    case 'about':
      return aboutSections(en, pick)
    case 'services': {
      const stations = [...new Set(order.map((k) => k.match(/^pages\.services\.stations\.(\d+)\./)?.[1]).filter(Boolean))].map(Number).sort((a, b) => a - b)
      return [
        sec('top', 'Top of the page', ['The introduction to your services.', 'The top of the Services page.', 'Explains how your services fit together.', 'What you do, and what your prices mean.'], pick(['eyebrow', 'title', 'lede', 'note'].map((k) => `pages.services.${k}`)), at('/services', '#services')),
        ...stations.map((i) => {
          const id = en.get(`pages.services.stations.${i}.key`) ?? ''
          const name = en.get(`belt.stations.${i}.a`) || `Station ${i + 1}`
          return sec(`st${i + 1}`, name, [`Your ${name} services, with prices.`, `Part ${i + 1} of the Services page.`, 'Lets clients see what they get and a starting price.', 'One sentence per service. Prices as numbers only.'],
            pick(new RegExp(`^pages\\.services\\.stations\\.${i}\\.`)), at('/services', `#${id}`),
            { link: { text: `The name “${name}” is shared with the Home page.`, label: 'Change it there', href: '/admin/page-text/home?section=belt' } })
        }),
        sec('words', 'Words around prices', ['Small words shown next to every price.', 'Services page, beside service names and prices.', 'Tells clients how each price works.', 'One to three words each.'], pick(/^pages\.services\.(from_|currency|perMonth|basis\w+)$/), at('/services', '#design .svcs-row:nth-child(-n+2)', '#digital .svcs-row:nth-child(2)')),
        sec('end', 'End of the page', ['The last sentence of the page.', 'Just above the contact form.', 'Invites visitors to write to you.', 'One friendly sentence.'], pick(['pages.services.ctaLabel']), at('/services', '#talk .foot-ask > h2')),
      ]
    }
    case 'work':
      return [
        sec('top', 'Words at the top', ['The introduction above your projects.', 'The top of the Work page.', 'Sets the tone before people look around.', 'One sentence, then a short explanation.'], pick(['eyebrow', 'title', 'lede'].map((k) => `pages.work.${k}`)), at('/work', '#work .eyebrow', '#work h2', '#work .lede')),
        sec('filter', 'Filter buttons', ['The words around the filter buttons.', 'Work page, above the project cards.', 'Helps visitors find the right projects.', 'One or two words per button.'], pick(['pages.catsAll', 'pages.work.clientNote', 'pages.work.clientClear', 'pages.empty', 'pages.work.filterLabel']), at('/work', '#workClient', '.wfilter', '#workEmpty'),
          { link: { text: 'The other filter buttons are your four station names.', label: 'Change them on Home', href: '/admin/page-text/home?section=belt' } }),
        sec('names', 'Service names', ['The services you can choose for a project.', 'On the cards and pages of all projects that use them.', 'Shows visitors what you did.', 'One or two words each.'], pick(/^subs\.[^.]+\.t$/).map((f) => ({ ...f, unseen: 'No project on your website uses this service yet, so visitors don’t see this word.' })), at('/work', '#workGrid'),
          { note: 'A new name changes on every project that uses it.', link: { text: 'To choose the services of one project, open that project:', label: 'Your projects', href: '/admin/page-text/work' } }),
        sec('labels', 'Words on project pages', ['Small headings and buttons.', 'On the page of every project.', 'Guides visitors through each project.', 'Short words. They are the same for all projects.'],
          pick(['back', 'fClient', 'fYear', 'fWork', 'fStation', 'of', 'station', 'scroll', 'arrived', 'real', 'made', 'outcome', 'visit', 'more', 'moreN', 'next', 'gallery', 'prev', 'next2', 'close'].map((k) => `pages.cs.${k}`)), ctx.project ? at(`/work/${ctx.project}`, '#case') : []),
        sec('end', 'End of the page', ['The last words of the page.', 'Under the projects, and above the contact form.', 'Invites visitors to write to you.', 'One friendly sentence.'], pick(['pages.work.svcLink', 'pages.work.cta']), at('/work', '.work-svc', '#talk .foot-ask > h2')),
      ]
    case 'tools':
      return [
        sec('top', 'Words at the top', ['The introduction above your tools.', 'The top of the Tools page.', 'Explains why you share these tools.', 'One sentence, then a short explanation.'], pick(['eyebrow', 'title', 'lede', 'empty'].map((k) => `pages.tools.${k}`)), at('/tools', '#tools')),
        sec('labels', 'Small words on tools', ['Small labels on cards and tool pages.', 'On each tool card, and on each tool’s own page.', 'Tells visitors what kind of thing they are looking at.', 'One to three words each.'], pick(['kindTool', 'kindNote', 'wip', 'wipLong', 'back'].map((k) => `pages.tools.${k}`)),
          ctx.tool ? [{ label: 'Cards', path: '/tools', show: ['.tools'] }, { label: 'Tool page', path: `/tools/${ctx.tool}`, show: ['#tools'] }] : []),
        sec('end', 'End of the page', ['The last sentence of the page.', 'Just above the contact form.', 'Invites visitors to write to you.', 'One friendly sentence.'], pick(['pages.tools.cta']), at('/tools', '#talk .foot-ask > h2')),
      ]
    case 'header':
      return [
        sec('menu', 'Logo and menu', ['Your logo and the names in the menu.', 'The top of every page.', 'Helps visitors find their way.', 'One or two words per menu name.'], pick(/^nav\.\d+\.label$/), [{ label: 'Header', path: '', show: ['body > header'], width: 1100 }],
          { images: [{ field: 'headerLogo', label: 'Logo', hint: 'Use a transparent PNG or SVG that is wider than it is tall. The large animated logo on Home stays as it is.', original: null, selector: 'header .mk img' }] }),
        sec('side', 'Side words', ['The small vertical words on the left edge.', 'Home page, on large screens only.', 'Shows visitors which part they are reading.', 'One word in capitals.'], pick(Object.keys(RAIL).map((k) => `rail.${k}`)), [{ label: 'Side words', path: '', show: ['#railLabel'], width: 1100 }]),
      ]
    case 'footer':
      return [
        sec('invite', 'Invitation', ['The large invitation to write to you.', 'The top of the yellow area, on every page.', 'Encourages visitors to contact you.', 'One question or sentence, and your email.'], pick(['eyebrow', 'ask', 'sub', 'email'].map((k) => `footer.${k}`)), at('', '#talk .foot-ask > .eyebrow', '#talk .foot-ask > h2', '#talk .foot-sub', '#talk .big-mail')),
        sec('form', 'Contact form', ['The words in the contact form.', 'Yellow area, under the invitation.', 'Helps visitors send you a message.', 'Short, friendly words.'], pick(['qLabel', 'qOpts.0', 'qOpts.1', 'qOpts.2', 'qOpts.3', 'qOpts.4', 'fName', 'fEmail', 'fMsg', 'fSend', 'fSending', 'fSent', 'fErr'].map((k) => `footer.${k}`)), at('', '#talkForm')),
        sec('taipei', 'Taipei contact', ['Your Taipei phone, email and LINE.', 'Yellow area, near the bottom.', 'Lets people reach you directly.', 'Check every number and link twice.'], pick(['colTaipei', 'taipei.0', 'taipei.1', 'line', 'lineHref'].map((k) => `footer.${k}`)), at('', '#talk .foot-cols')),
        sec('pp', 'Phnom Penh offices', ['Links to your Phnom Penh companies.', 'Yellow area, near the bottom.', 'Sends visitors to your other websites.', 'A name, a short line, and the full link.'], pick(['footer.colPP', ...order.filter((k) => /^footer\.pp\./.test(k)).sort()]), at('', '#talk .foot-cols')),
        sec('social', 'Social media and company name', ['Your social links and legal name.', 'The very bottom of every page.', 'Lets people follow you.', 'Full links, starting with https://'], pick(['footer.colSite', 'footer.colSocial', ...order.filter((k) => /^footer\.social\./.test(k)).sort().reverse().sort((a, b) => a.split('.')[2].localeCompare(b.split('.')[2])), 'footer.legal']), at('', '#talk .foot-cols', '#talk .foot-base')),
      ]
    case 'shared':
      return [
        sec('search', 'Browser tab and shared links', ['Your website’s title, description and pictures.', 'Browser tabs, Google, and links shared in LINE or Facebook.', 'Helps people recognise and choose your website.', 'Your name, and what you do in one sentence.'], pick(['siteTitle', 'siteDescription']), [], {
          mock: 'browser',
          images: [
            { field: 'favicon', label: 'Browser tab icon', hint: 'A square picture, at least 64 × 64.', original: null },
            { field: 'shareImage', label: 'Picture for shared links', hint: 'Best size 1200 × 630.', original: null },
          ],
        }),
      ]
  }
  return []
}

/* ───────────── About ───────────── */
const P = 'pages.about'
const HELP: [string, string, string][] = [
  ['How and why your company began.', 'Helps visitors connect with your story.', 'The reason you started, in plain words.'],
  ['The kind of client you work best with.', 'Lets visitors see if you are right for them.', 'Who you suit, and who you don’t.'],
  ['Your name for the people on your team.', 'Shows how your team works.', 'What makes your people different.'],
  ['The founder’s background, with a photo.', 'Shows visitors who is behind the company.', 'One idea per paragraph, and a clear photo.'],
  ['What happens when design meets strategy.', 'Explains the result clients can expect.', 'Short, concrete sentences.'],
  ['The people who support your main team.', 'Shows you can handle bigger projects.', 'What the wider team does for clients.'],
  ['A thank-you for your ten years.', 'Ends your story on a warm note.', 'Check that the date is still right.'],
]
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']

function aboutSections(en: Map<string, string>, pick: (k: string[]) => TextField[]): SectionDef[] {
  const indexes = [...new Set([...en.keys()].map((k) => k.match(/^pages\.about\.sections\.(\d+)\./)?.[1]).filter(Boolean))].map(Number).sort((a, b) => a - b)
  const set = (fields: TextField[], over: Record<string, Partial<TextField>>) => fields.map((f) => ({ ...f, ...over[f.key] }))
  if (!indexes.length) return []
  return [
    {
      id: 'top', name: 'Top of the page', what: 'The introduction to your company.', where: 'The top of the About page.', use: 'Makes visitors want to read your story.', tip: 'One strong sentence, then a short introduction.',
      views: [{ label: 'Page', path: '/about', show: ['#about'] }],
      fields: set(pick([`${P}.eyebrow`, `${P}.title`, `${P}.lede`]), {
        [`${P}.eyebrow`]: { label: 'Small heading', hint: 'The small blue words above the title.' }, [`${P}.title`]: { label: 'Title', hint: 'The large sentence at the top.' }, [`${P}.lede`]: { label: 'Introduction', hint: 'Two sentences are enough.', long: true },
      }),
    },
    ...indexes.map((i): SectionDef => {
      const [what, use, tip] = HELP[i] ?? ['One part of your story.', 'Tells visitors more about you.', 'One idea per paragraph.']
      const photo = i === FOUNDER_INDEX
      const ps = [...en.keys()].filter((k) => k.startsWith(`${P}.sections.${i}.ps.`)).sort((a, b) => Number(a.split('.').pop()) - Number(b.split('.').pop()))
      return {
        id: `s${i + 1}`, name: en.get(`${P}.sections.${i}.h`) || `Section ${i + 1}`, what, use, tip,
        where: `The ${NTH[i] ?? `${i + 1}th`} part of the About page.`,
        views: [{ label: 'Page', path: '/about', show: [`main > .abt:nth-of-type(${i + 2})`] }],
        images: photo ? [{ field: 'aboutPhoto', label: 'Photo', hint: 'Visitors can click it to see it larger.', original: ABOUT_PHOTO, selector: '.abt-thumb img' }] : undefined,
        fields: set(pick([`${P}.sections.${i}.h`, ...(photo ? [`${P}.photoCap`, `${P}.photoAlt`] : []), ...ps, ...(photo ? [`${P}.photoZoom`, `${P}.photoClose`] : [])]), {
          [`${P}.sections.${i}.h`]: { label: 'Heading', hint: 'Shown to the left of the text.' },
          [`${P}.photoCap`]: { label: 'Words under the photo', hint: 'One short sentence.' },
          [`${P}.photoAlt`]: { label: 'Photo description', hint: 'Not visible. Read aloud to blind visitors. Update it when you change the photo.' },
          ...Object.fromEntries(ps.map((k, n) => [k, { label: `Paragraph ${n + 1}`, long: true }])),
          [`${P}.photoZoom`]: { label: 'Hidden label: open the photo', hint: 'Not visible. Read aloud to blind visitors.' },
          [`${P}.photoClose`]: { label: 'Hidden label: close the photo', hint: 'Not visible. Read aloud to blind visitors.' },
        }),
      }
    }),
    {
      id: 'end', name: 'End of the page', what: 'The last sentence of the page.', where: 'Just above the contact form.', use: 'Invites visitors to write to you.', tip: 'One friendly sentence.',
      views: [{ label: 'Page', path: '/about', show: ['#talk .foot-ask > h2'] }],
      fields: set(pick([`${P}.cta`]), { [`${P}.cta`]: { label: 'Closing sentence', hint: 'Shown large above your email address.' } }),
    },
  ]
}

/* ───────────── One project / one tool ───────────── */
const sel = (slug: string, list: string) => `${list} a[href$="/${slug}/"]`
export function itemSection(page: ItemPage, item: { id: Id; title: string; slug: string }, services: { value: string; label: string; group?: string }[], stations: { value: string; label: string }[]): SectionDef {
  const base = { id: `item-${item.id}`, name: item.title || 'Untitled' }
  if (page === 'work')
    return {
      ...base, what: 'One of your projects.', where: 'A card on the Work page, and its own page.', use: 'Shows new clients what you can do.', tip: 'A clear name, one sentence, and good pictures.',
      views: [{ label: 'Its own page', path: `/work/${item.slug}`, show: ['#case'] }, { label: 'Its card', path: '/work', show: [sel(item.slug, '#workGrid')] }],
      steps: [
        { title: 'Cover picture', hint: 'Visitors see this on the Work page. Keep the main subject in the middle. Without a picture, they see a coloured box.', art: 'card', has: ['cover'] },
        { title: 'More pictures inside the project', hint: 'Visitors see these after they click the project. They can move left and right, and click a picture to see it larger.', art: 'inside', has: ['gallery'] },
        { title: 'Name and short summary', has: ['title', 'summary'] },
        { title: 'Story, client, year and services', has: ['story.arrived', 'story.real', 'story.made', 'story.outcome', 'client', 'date', 'sub'] },
        { title: 'Optional extras', has: ['liveUrl', 'body'] },
      ],
      images: [{ field: 'cover', label: 'Cover picture', hint: '', original: null, library: 'item' }],
      more: [
        { name: 'visible', type: 'switch', label: 'Show this project on the website', hint: 'New projects start hidden.' },
        { name: 'client', type: 'text', label: 'Client', hint: 'The same in both languages.' },
        { name: 'date', type: 'year', label: 'Year', hint: 'For example 2023. Newer projects come first.' },
        { name: 'sub', type: 'services', label: 'Services', hint: 'Pick one or more from the same station. Is one missing? Add it under Work, “Service names”.', options: services },
        { name: 'gallery', type: 'gallery', label: 'More pictures inside the project' },
        { name: 'liveUrl', type: 'url', label: 'Link to the project’s live website', hint: 'Optional. Starts with https://' },
        { name: 'body', type: 'rich', label: 'Extra write-up', hint: 'Optional. Shown after the story.' },
      ],
      fields: [
        { key: 'title', label: 'Project name', required: true }, { key: 'summary', label: 'One-sentence summary', hint: 'Shown on the card and under the name.' },
        { key: 'story.arrived', label: 'What they came in with', group: 'The story', long: true }, { key: 'story.real', label: 'The problem they actually had', long: true },
        { key: 'story.made', label: 'What we made', long: true }, { key: 'story.outcome', label: 'What changed', long: true },
      ],
    }
  return {
    ...base, what: 'One of your tools or notes.', where: 'A card on the Tools page, and its own page.', use: 'Shares something useful with visitors.', tip: 'A clear name, one or two sentences, then the full text.',
    views: [{ label: 'Its own page', path: `/tools/${item.slug}`, show: ['#tools'] }, { label: 'Its card', path: '/tools', show: [sel(item.slug, '.tools')] }],
    more: [
      { name: 'visible', type: 'switch', label: 'Show this tool on the website', hint: 'New tools start hidden.' },
      { name: 'kind', type: 'select', label: 'Type', options: [{ value: 'tool', label: 'Tool: finished and ready to use' }, { value: 'note', label: 'Note: a thought in progress' }] },
      { name: 'station', type: 'select', label: 'Station', hint: 'Decides the small icon on the card.', options: [{ value: '', label: 'No icon' }, ...stations] },
      { name: 'pending', type: 'switch', label: 'The full text is still being written', hint: 'Shows a small label on the card.' },
      { name: 'body', type: 'rich', label: 'Full text', hint: 'The page visitors see when they click the card.' },
    ],
    fields: [
      { key: 'title', label: 'Tool name', required: true }, { key: 'kicker', label: 'Small words above the name', hint: 'Optional.' }, { key: 'summary', label: 'Short summary', hint: 'One or two sentences, shown on the card.', long: true, required: true },
    ],
  }
}

/* ───────────── Comparing versions ───────────── */
const richEmpty = (v: unknown): boolean => {
  const root = (v as { root?: { children?: unknown[] } } | null)?.root
  if (!root) return false
  const has = (n: unknown): boolean => { const x = n as { text?: string; type?: string; children?: unknown[] }; return !!x.text?.trim() || (!!x.type && !['root', 'paragraph', 'text', 'linebreak'].includes(x.type)) || (x.children ?? []).some(has) }
  return !(root.children ?? []).some(has)
}
const richBlank = (v: unknown) => v == null || richEmpty(v)
/** Same content = same string, whatever the order of the object's keys. Empty, missing and null count as equal. */
const canon = (v: unknown): string => {
  if (v == null || v === '' || richEmpty(v) || (Array.isArray(v) && !v.length)) return ''
  if (Array.isArray(v)) return `[${v.map(canon).join(',')}]`
  if (typeof v === 'object') return `{${Object.keys(v).sort().filter((k) => canon((v as Record<string, unknown>)[k]) !== '').map((k) => `${k}:${canon((v as Record<string, unknown>)[k])}`).join(',')}}`
  return JSON.stringify(typeof v === 'number' ? String(v) : v)
}
const keysOf = (a?: object, b?: object) => [...new Set([...Object.keys(a ?? {}), ...Object.keys(b ?? {})])]
export type Diff = { texts: [string, string][]; images: string[]; more: string[] }
export function diffValues(a: SectionValues, b: SectionValues): Diff {
  const texts: [string, string][] = []
  for (const k of keysOf(a.texts, b.texts)) for (const l of keysOf(a.texts[k], b.texts[k])) if ((a.texts[k]?.[l] ?? '') !== (b.texts[k]?.[l] ?? '')) texts.push([k, l])
  return {
    texts,
    images: keysOf(a.images, b.images).filter((k) => canon(a.images?.[k]) !== canon(b.images?.[k])),
    more: keysOf(a.more, b.more).filter((k) => canon(a.more?.[k]) !== canon(b.more?.[k])),
  }
}
export const countDiff = (d: Diff) => d.texts.length + d.images.length + d.more.length
export const sameValues = (a: SectionValues, b: SectionValues) => !countDiff(diffValues(a, b))

/** The names of the changed boxes, for messages. */
export function changedNames(def: SectionDef, d: Diff): string[] {
  const f = (k: string) => def.fields.find((x) => x.key === k)
  const base = (n: string) => def.more?.find((x) => x.name === n.split('.')[0])?.label ?? n
  return [...new Set([
    ...d.texts.map(([k]) => (f(k)?.group ? `${f(k)?.group}: ${f(k)?.label}` : (f(k)?.label ?? k))),
    ...d.images.map((n) => def.images?.find((x) => x.field === n)?.label ?? n),
    ...d.more.map(base),
  ])]
}

/** Things that must be put right before publishing. Only looks at what changed. */
export function problems(def: SectionDef, values: SectionValues, live: SectionValues): string[] {
  const out = new Set<string>()
  const d = diffValues(live, values)
  // The database needs a name in every language that has any words of its own.
  for (const f of def.fields.filter((x) => x.required)) {
    for (const l of Object.keys(values.texts[f.key] ?? {})) {
      const used = Object.values(values.texts).some((t) => t[l]?.trim()) || !richBlank(values.more?.[`body.${l}`])
      if (l !== 'en' && used && !values.texts[f.key]?.[l]?.trim()) out.add(`“${f.label}” is also needed in the other language. You can repeat the English words.`)
    }
  }
  for (const [k, l] of d.texts) {
    const f = def.fields.find((x) => x.key === k)
    if (!f) continue
    const v = values.texts[k]?.[l]?.trim() ?? ''
    const name = f.group ? `“${f.group}: ${f.label}”` : `“${f.label}”`
    if (f.required && l === 'en' && !v) out.add(`${name} cannot be empty.`)
    if (!v) { if (f.kind === 'price' || f.kind === 'url' || f.kind === 'email') out.add(`${name} cannot be empty.`); continue }
    if (f.kind === 'price' && !/^(\d{1,3}(,\d{3})+|\d+)$/.test(v)) out.add(`${name} must be a number, for example 50,000.`)
    if (f.kind === 'url' && !isLink(v)) out.add(`${name} must be a full link that starts with https://`)
    if (f.kind === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) out.add(`${name} must be an email address.`)
    for (const t of f.tokens ?? []) if (v.split(t).length !== 2) out.add(`${name} must contain ${t} exactly once.`)
    if (f.bold && v.split('*').length !== 3) out.add(`${name} must have one word or phrase between two stars, like *this*.`)
  }
  for (const n of d.more) {
    const m = def.more?.find((x) => x.name === n)
    const v = values.more?.[n]
    if (m?.type === 'url' && v && !isLink(String(v))) out.add(`“${m.label}” must be a full link that starts with https://`)
    if (m?.type === 'year' && v && !/^\d{4}(-\d{2}(-\d{2})?)?$/.test(String(v))) out.add(`“${m.label}” must be a year, for example 2023.`)
    if (m?.type === 'services' && !(v as unknown[] | null)?.length) out.add('Pick at least one service.')
  }
  return [...out]
}
const isLink = (v: string) => { try { return ['https:', 'http:'].includes(new URL(v).protocol) } catch { return false } }
