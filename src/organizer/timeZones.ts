import { isValidTimeZone, offsetAt } from '../lib/time.ts'

/** Time zone IDs to offer in the event form, read on the server so server and browser render the same list. */
export function timeZoneOptions(): string[] {
  const zones = Intl.supportedValuesOf('timeZone')
  return zones.includes('UTC') ? zones : [...zones, 'UTC']
}

/**
 * Zones that were renamed: the ID JavaScript engines still list -> the current IANA name.
 * Both name the same zone, so events keep the ID they have; only what is shown and searched changes.
 */
const CURRENT_NAMES: Record<string, string> = {
  'Africa/Asmera': 'Africa/Asmara',
  'America/Buenos_Aires': 'America/Argentina/Buenos_Aires',
  'America/Catamarca': 'America/Argentina/Catamarca',
  'America/Coral_Harbour': 'America/Atikokan',
  'America/Cordoba': 'America/Argentina/Cordoba',
  'America/Godthab': 'America/Nuuk',
  'America/Indianapolis': 'America/Indiana/Indianapolis',
  'America/Jujuy': 'America/Argentina/Jujuy',
  'America/Louisville': 'America/Kentucky/Louisville',
  'America/Mendoza': 'America/Argentina/Mendoza',
  'Asia/Calcutta': 'Asia/Kolkata',
  'Asia/Katmandu': 'Asia/Kathmandu',
  'Asia/Rangoon': 'Asia/Yangon',
  'Asia/Saigon': 'Asia/Ho_Chi_Minh',
  'Atlantic/Faeroe': 'Atlantic/Faroe',
  'Europe/Kiev': 'Europe/Kyiv',
  'Pacific/Enderbury': 'Pacific/Kanton',
  'Pacific/Ponape': 'Pacific/Pohnpei',
  'Pacific/Truk': 'Pacific/Chuuk',
}

/** Spellings the IDs lack. */
const CITY_NAMES: Record<string, string> = { DumontDUrville: 'Dumont d’Urville' }

export interface TimeZoneOption {
  /** The value the form sends and the event stores, e.g. "Asia/Calcutta". */
  id: string
  /** The zone's current IANA name, e.g. "Asia/Kolkata"; the same as `id` for most zones. */
  currentId: string
  /** "Kolkata" */
  city: string
  /** "Asia"; "America / Argentina"; empty for UTC. */
  region: string
  offsetMinutes: number
  /** "UTC+5:30" */
  offset: string
  /** What the picker shows once chosen: "Kolkata (UTC+5:30)". */
  label: string
}

/** 330 -> "UTC+5:30", -180 -> "UTC-3", 0 -> "UTC+0". */
export function formatOffset(offsetMinutes: number): string {
  const abs = Math.abs(offsetMinutes)
  const minutes = abs % 60
  return `UTC${offsetMinutes < 0 ? '-' : '+'}${Math.floor(abs / 60)}${minutes ? `:${String(minutes).padStart(2, '0')}` : ''}`
}

function describe(id: string, at: number): TimeZoneOption {
  const currentId = CURRENT_NAMES[id] ?? id
  const parts = currentId.split('/')
  const last = parts.pop()!
  const city = CITY_NAMES[last] ?? last.replaceAll('_', ' ')
  const offsetMinutes = Math.round(offsetAt(at, id) / 60_000)
  const offset = formatOffset(offsetMinutes)
  return {
    id,
    currentId,
    city,
    region: parts.join(' / ').replaceAll('_', ' '),
    offsetMinutes,
    offset,
    label: city === 'UTC' ? 'UTC' : `${city} (${offset})`,
  }
}

/**
 * The options for the given zone IDs, each with its UTC offset at `at` (offsets change with daylight saving time),
 * ordered west to east and then by city. IDs the runtime does not know are left out.
 */
export function describeTimeZones(ids: readonly string[], at: Date): TimeZoneOption[] {
  const ms = Number.isNaN(at.getTime()) ? Date.now() : at.getTime()
  return ids
    .filter(isValidTimeZone)
    .map((id) => describe(id, ms))
    .sort((a, b) => a.offsetMinutes - b.offsetMinutes || a.city.localeCompare(b.city, 'en'))
}

/** The option for a zone ID, whether it is the listed ID or the zone's other (older or current) name. */
export function findTimeZone(options: readonly TimeZoneOption[], id: string): TimeZoneOption | undefined {
  if (!id) return undefined
  const currentId = CURRENT_NAMES[id] ?? id
  return options.find((o) => o.id === id) ?? options.find((o) => o.currentId === currentId)
}

/** Lower case, without accents, and with every run of punctuation as one space: "Port-au-Prince" -> "port au prince". */
function normalize(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9+:]+/g, ' ')
    .trim()
}

/** "gmt +5.30", "utc+05:30", "+5:30" -> "utc+5:30"; null when the query is not an offset. */
function offsetQuery(query: string): string | null {
  const match = /^(?:utc|gmt)?\s*([+\-−])\s*0?(\d{1,2})(?:[:.](\d{0,2}))?$/i.exec(query.trim())
  if (!match) return null
  return `utc${match[1] === '+' ? '+' : '-'}${match[2]}${match[3] ? `:${match[3]}` : ''}`
}

/**
 * The options matching what was typed, best first: a city starting with it, then a word of the city, region or an
 * older name starting with it, then any of those containing it. "utc+1" or "+5:30" finds zones by offset.
 * An empty query gives every option.
 */
export function searchTimeZones(options: readonly TimeZoneOption[], query: string): TimeZoneOption[] {
  const offset = offsetQuery(query)
  if (offset) {
    const exact = options.filter((o) => o.offset.toLowerCase() === offset)
    return [...exact, ...options.filter((o) => o.offset.toLowerCase().startsWith(offset) && !exact.includes(o))]
  }
  const q = normalize(query)
  if (!q) return [...options]

  const rank = (o: TimeZoneOption): number => {
    const city = normalize(o.city)
    if (city.startsWith(q)) return 0
    // The listed ID too, so the name a zone used to have ("Calcutta", "Kiev") still finds it.
    const text = `${city} ${normalize(o.region)} ${normalize(o.id)} ${normalize(o.offset)}`
    if (` ${text}`.includes(` ${q}`)) return 1
    return text.includes(q) ? 2 : -1
  }
  return options
    .map((option) => ({ option, rank: rank(option) }))
    .filter((r) => r.rank >= 0)
    .sort((a, b) => a.rank - b.rank)
    .map((r) => r.option)
}
