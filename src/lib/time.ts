// Converts between a wall-clock time at the venue ("2027-02-12T22:00", what a
// datetime-local input holds) and the ISO string with offset that events store.

const LOCAL_PATTERN = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})(?::00)?$/

export function isValidTimeZone(timeZone: string): boolean {
  if (!timeZone) return false
  try {
    new Intl.DateTimeFormat('en-US', { timeZone })
    return true
  } catch {
    return false
  }
}

function wallClockParts(ms: number, timeZone: string) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone,
    hourCycle: 'h23',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  }).formatToParts(new Date(ms))
  const get = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((p) => p.type === type)!.value)
  return { year: get('year'), month: get('month'), day: get('day'), hour: get('hour'), minute: get('minute'), second: get('second') }
}

/** The zone's offset from UTC at the given instant, in milliseconds. */
export function offsetAt(ms: number, timeZone: string): number {
  const p = wallClockParts(ms, timeZone)
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second)
  return wall - Math.floor(ms / 1000) * 1000
}

const pad = (n: number) => String(n).padStart(2, '0')

/** "2027-02-12T22:00" in a time zone, as shown by a datetime-local input. */
export function isoToZonedLocal(iso: string, timeZone: string): string {
  const p = wallClockParts(Date.parse(iso), timeZone)
  return `${p.year}-${pad(p.month)}-${pad(p.day)}T${pad(p.hour)}:${pad(p.minute)}`
}

/**
 * Turns a wall-clock time in a time zone into an ISO string with that zone's offset,
 * e.g. ("2027-02-12T22:00", "Europe/Berlin") -> "2027-02-12T22:00:00+01:00".
 * Returns null for malformed input or a time that does not exist there (a DST gap).
 */
export function zonedLocalToIso(local: string, timeZone: string): string | null {
  const match = LOCAL_PATTERN.exec(local)
  if (!match || !isValidTimeZone(timeZone)) return null
  const [, y, mo, d, h, mi] = match.map(Number) as [number, number, number, number, number, number]
  const wall = Date.UTC(y, mo - 1, d, h, mi)
  if (Number.isNaN(wall)) return null
  // Guess with the offset at the wall time, then correct with the offset at the guessed instant.
  let instant = wall - offsetAt(wall, timeZone)
  instant = wall - offsetAt(instant, timeZone)
  const normalized = `${y}-${pad(mo)}-${pad(d)}T${pad(h)}:${pad(mi)}`
  if (isoToZonedLocal(new Date(instant).toISOString(), timeZone) !== normalized) return null

  const offsetMinutes = Math.round(offsetAt(instant, timeZone) / 60_000)
  const sign = offsetMinutes < 0 ? '-' : '+'
  const abs = Math.abs(offsetMinutes)
  return `${normalized}:00${sign}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`
}
