/* The fifteen services and the station each belongs to (from the original site).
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

/** Returns an error message if the services span more than one station, otherwise null. */
export function stationConflict(subs: readonly string[] | null | undefined): string | null {
  const keys = (subs ?? []).filter((k): k is SubKey => k in STATION_OF)
  const stations = [...new Set(keys.map((k) => STATION_OF[k]))]
  if (stations.length <= 1) return null
  return `One case, one station — these span ${stations.join(' and ')}: ${keys.map((k) => `${k} (${STATION_OF[k]})`).join(', ')}. Split the odd one into its own entry with the same client.`
}
