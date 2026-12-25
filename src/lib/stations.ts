/* The fifteen services the site started with, and the station each belongs to (from the original site).
   One case = one station: all of a case's services must share a station. */
export const STATIONS = ['strategy', 'design', 'digital', 'campaigns'] as const

export const STATION_OF = {
  workshop: 'strategy', positioning: 'strategy', naming: 'strategy', research: 'strategy', market: 'strategy',
  identity: 'design', packaging: 'design', print: 'design', space: 'design',
  web: 'digital', care: 'digital', marketing: 'digital',
  creative: 'campaigns', events: 'campaigns', production: 'campaigns',
} as const

export type SubKey = keyof typeof STATION_OF

export const SUB_OPTIONS = (Object.keys(STATION_OF) as SubKey[]).map((k) => ({
  label: `${k[0].toUpperCase()}${k.slice(1)} (${STATION_OF[k]})`,
  value: k,
}))

/** One service of a website: `subs.<key>.t` is its name and `subs.<key>.s` its station (rows in site-strings). */
export type Service = { key: string; name: string; station: string }

/** The services of a website, station by station. Owners add and remove them (Work > Service names);
    the built-in list above only counts for a website that has no service rows at all. */
export function servicesOf(en: Map<string, string>): Service[] {
  const found: Service[] = []
  for (const [k, station] of en) {
    const key = k.match(/^subs\.([^.]+)\.s$/)?.[1]
    if (key && (STATIONS as readonly string[]).includes(station)) found.push({ key, station, name: en.get(`subs.${key}.t`) || key.charAt(0).toUpperCase() + key.slice(1) })
  }
  const list = found.length ? found : SUB_OPTIONS.map((o) => ({ key: o.value as string, station: STATION_OF[o.value] as string, name: o.value.charAt(0).toUpperCase() + o.value.slice(1) }))
  return STATIONS.flatMap((st) => list.filter((x) => x.station === st))
}
export const stationMap = (list: Service[]): Record<string, string> => Object.fromEntries(list.map((x) => [x.key, x.station]))

/** Returns an error message if the services span more than one station, otherwise null. */
export function stationConflict(subs: readonly string[] | null | undefined, stationOf: Record<string, string> = STATION_OF): string | null {
  const keys = (subs ?? []).filter((k) => Object.hasOwn(stationOf, k))
  const stations = [...new Set(keys.map((k) => stationOf[k]))]
  if (stations.length <= 1) return null
  return `One case, one station — these span ${stations.join(' and ')}: ${keys.map((k) => `${k} (${stationOf[k]})`).join(', ')}. Split the odd one into its own entry with the same client.`
}
