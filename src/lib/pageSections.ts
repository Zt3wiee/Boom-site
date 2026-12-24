/** The sections of a page as the owner sees them, in website order. Used by the page editor (labels, help) and by
    the publish code (which texts belong to a section). The About page is the first page that uses it. */

export type SectionField = { key: string; label: string; hint?: string; long?: boolean }
export type SectionDef = {
  id: string
  name: string
  what: string
  where: string
  use: string
  tip: string
  photo?: boolean
  fields: SectionField[]
}

/** Position of the About section that shows the photo (first = 0). Fixed, so its number badge can never move the photo. */
export const FOUNDER_INDEX = 3
const P = 'pages.about'
const isBadge = (key: string) => /^pages\.about\.sections\.\d+\.n$/.test(key)
/** Texts that only change through Publish / Undo in the page editor. */
export const isPageEditorKey = (key?: string | null): boolean => !!key && key.startsWith(`${P}.`)
export const isLockedKey = (key?: string | null): boolean => !!key && isBadge(key)

type Help = { what: string; use: string; tip: string }
const HELP: Help[] = [
  { what: 'How and why your company began.', use: 'Helps visitors connect with your story.', tip: 'The reason you started, in plain words.' },
  { what: 'The kind of client you work best with.', use: 'Lets visitors see if you are right for them.', tip: 'Who you suit, and who you don’t.' },
  { what: 'Your name for the people on your team.', use: 'Shows how your team works.', tip: 'What makes your people different.' },
  { what: 'The founder’s background, with a photo.', use: 'Shows visitors who is behind the company.', tip: 'One idea per paragraph, and a clear photo.' },
  { what: 'What happens when design meets strategy.', use: 'Explains the result clients can expect.', tip: 'Short, concrete sentences.' },
  { what: 'The people who support your main team.', use: 'Shows you can handle bigger projects.', tip: 'What the wider team does for clients.' },
  { what: 'A thank-you for your ten years.', use: 'Ends your story on a warm note.', tip: 'Check that the date is still right.' },
]
const NTH = ['first', 'second', 'third', 'fourth', 'fifth', 'sixth', 'seventh', 'eighth', 'ninth', 'tenth']

/** `en` maps every text key of the page to its English text. */
export function aboutSections(en: Map<string, string>): SectionDef[] {
  const has = (k: string) => en.has(k)
  const only = (f: SectionField[]) => f.filter((x) => has(x.key))
  const indexes = [...new Set([...en.keys()].map((k) => k.match(/^pages\.about\.sections\.(\d+)\./)?.[1]).filter(Boolean))].map(Number).sort((a, b) => a - b)
  return [
    {
      id: 'top', name: 'Top of the page', what: 'The introduction to your company.', where: 'The top of the About page.',
      use: 'Makes visitors want to read your story.', tip: 'One strong sentence, then a short introduction.',
      fields: only([
        { key: `${P}.eyebrow`, label: 'Small heading', hint: 'The small blue words above the title.' },
        { key: `${P}.title`, label: 'Title', hint: 'The large sentence at the top.' },
        { key: `${P}.lede`, label: 'Introduction', hint: 'Two sentences are enough.', long: true },
      ]),
    },
    ...indexes.map((i): SectionDef => {
      const h = HELP[i] ?? { what: 'One part of your story.', use: 'Tells visitors more about you.', tip: 'One idea per paragraph.' }
      const photo = i === FOUNDER_INDEX
      const ps = [...en.keys()].map((k) => k.match(new RegExp(`^pages\\.about\\.sections\\.${i}\\.ps\\.(\\d+)$`))?.[1]).filter(Boolean).map(Number).sort((a, b) => a - b)
      return {
        id: `s${i + 1}`,
        name: en.get(`${P}.sections.${i}.h`) || `Section ${i + 1}`,
        what: h.what, use: h.use, tip: h.tip,
        where: `The ${NTH[i] ?? `${i + 1}th`} part of the About page.`,
        photo,
        fields: only([
          { key: `${P}.sections.${i}.h`, label: 'Heading', hint: 'Shown to the left of the text.' },
          ...(photo
            ? [
                { key: `${P}.photoCap`, label: 'Words under the photo', hint: 'One short sentence.' },
                { key: `${P}.photoAlt`, label: 'Photo description', hint: 'Not visible. Read aloud to blind visitors. Update it when you change the photo.' },
              ]
            : []),
          ...ps.map((n) => ({ key: `${P}.sections.${i}.ps.${n}`, label: `Paragraph ${n + 1}`, long: true })),
          ...(photo
            ? [
                { key: `${P}.photoZoom`, label: 'Hidden label: open the photo', hint: 'Not visible. Read aloud to blind visitors.' },
                { key: `${P}.photoClose`, label: 'Hidden label: close the photo', hint: 'Not visible. Read aloud to blind visitors.' },
              ]
            : []),
        ]),
      }
    }),
    {
      id: 'end', name: 'End of the page', what: 'The last sentence of the page.', where: 'Just above the contact form.',
      use: 'Invites visitors to write to you.', tip: 'One friendly sentence.',
      fields: only([{ key: `${P}.cta`, label: 'Closing sentence', hint: 'Shown large above your email address.' }]),
    },
  ]
}

export type Texts = Record<string, Record<string, string | null>>
export type SectionValues = { texts: Texts; photo?: number | string | null }

const norm = (v: unknown) => (v == null ? '' : String(v))
/** What differs between two versions of a section: `[key, language]` pairs, plus the photo. */
export function diffValues(a: SectionValues, b: SectionValues): { texts: [string, string][]; photo: boolean } {
  const texts: [string, string][] = []
  for (const key of new Set([...Object.keys(a.texts), ...Object.keys(b.texts)]))
    for (const loc of new Set([...Object.keys(a.texts[key] ?? {}), ...Object.keys(b.texts[key] ?? {})]))
      if (norm(a.texts[key]?.[loc]) !== norm(b.texts[key]?.[loc])) texts.push([key, loc])
  return { texts, photo: norm(a.photo) !== norm(b.photo) }
}
export const sameValues = (a: SectionValues, b: SectionValues) => {
  const d = diffValues(a, b)
  return !d.texts.length && !d.photo
}
