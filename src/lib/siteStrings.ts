/** Helpers for the one-row-per-string "Site strings" collection.
    The front end still works with the nested object it always used (shape of the original ui.ts);
    these functions convert between that object and flat `{ key, text }` rows.
    Lists keep their position in the key: `why.steps.0.opts.1`. */

export type Flat = { key: string; text: string }

export function flatten(obj: unknown, prefix = '', out: Flat[] = []): Flat[] {
  if (Array.isArray(obj)) {
    obj.forEach((v, i) => flatten(v, prefix ? `${prefix}.${i}` : String(i), out))
  } else if (obj && typeof obj === 'object') {
    for (const [k, v] of Object.entries(obj)) flatten(v, prefix ? `${prefix}.${k}` : k, out)
  } else if (typeof obj === 'string') {
    out.push({ key: prefix, text: obj })
  }
  return out
}

const isIndex = (s: string) => /^\d+$/.test(s)

/** Rebuilds the nested object. Numeric path segments become list positions. */
export function unflatten(rows: Flat[]): Record<string, unknown> {
  const root: Record<string, unknown> = {}
  for (const { key, text } of rows) {
    const parts = key.split('.')
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    let node: any = root
    parts.forEach((part, i) => {
      const last = i === parts.length - 1
      if (last) {
        node[part] = text
        return
      }
      if (node[part] === undefined) node[part] = isIndex(parts[i + 1]) ? [] : {}
      node = node[part]
    })
  }
  return root
}

export const PAGE_OPTIONS = [
  { label: 'Home', value: 'home' },
  { label: 'Header & navigation', value: 'header' },
  { label: 'Footer', value: 'footer' },
  { label: 'About page', value: 'about' },
  { label: 'Services page', value: 'services' },
  { label: 'Tools pages', value: 'tools' },
  { label: 'Work pages', value: 'work' },
  { label: 'Shared labels', value: 'shared' },
  { label: 'Site title & description', value: 'meta' },
]

const HOME_GROUPS = new Set(['hero', 'why', 'how', 'ba', 'play', 'belief', 'voices', 'who', 'work', 'belt', 'subs'])
const PAGES = new Set(['about', 'services', 'tools', 'work'])

/** Which page an editor should look under, and the section inside it, from the key alone. */
export function classify(key: string): { page: string; section: string } {
  const [a, b, c] = key.split('.')
  if (a === 'siteTitle' || a === 'siteDescription') return { page: 'meta', section: a }
  if (a === 'nav' || a === 'rail') return { page: 'header', section: a }
  if (a === 'footer') return { page: 'footer', section: b ?? 'footer' }
  if (a === 'pages') {
    if (PAGES.has(b)) return { page: b, section: c ?? b }
    return { page: 'shared', section: b ?? 'pages' }
  }
  if (HOME_GROUPS.has(a)) return { page: 'home', section: a }
  return { page: 'shared', section: a }
}
