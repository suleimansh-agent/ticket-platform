import { describe, expect, it } from 'vitest'
import { isoToZonedLocal, isValidTimeZone, zonedLocalToIso } from './time'

describe('zonedLocalToIso', () => {
  it('adds the zone offset in winter and summer', () => {
    expect(zonedLocalToIso('2027-02-12T22:00', 'Europe/Berlin')).toBe('2027-02-12T22:00:00+01:00')
    expect(zonedLocalToIso('2027-07-12T22:00', 'Europe/Berlin')).toBe('2027-07-12T22:00:00+02:00')
    expect(zonedLocalToIso('2027-03-18T09:00', 'America/New_York')).toBe('2027-03-18T09:00:00-04:00')
    expect(zonedLocalToIso('2027-03-18T09:00', 'Asia/Kolkata')).toBe('2027-03-18T09:00:00+05:30')
    expect(zonedLocalToIso('2027-03-18T09:00', 'UTC')).toBe('2027-03-18T09:00:00+00:00')
  })

  it('accepts seconds of zero from datetime-local inputs', () => {
    expect(zonedLocalToIso('2027-02-12T22:00:00', 'Europe/Berlin')).toBe('2027-02-12T22:00:00+01:00')
  })

  it('rejects malformed input, unknown zones and times skipped by DST', () => {
    expect(zonedLocalToIso('12/02/2027 22:00', 'Europe/Berlin')).toBeNull()
    expect(zonedLocalToIso('2027-02-30T22:00', 'Europe/Berlin')).toBeNull()
    expect(zonedLocalToIso('2027-02-12T22:00', 'Mars/Olympus')).toBeNull()
    expect(zonedLocalToIso('2027-03-28T02:30', 'Europe/Berlin')).toBeNull()
  })
})

describe('isoToZonedLocal', () => {
  it('shows the instant as wall-clock time in the zone', () => {
    expect(isoToZonedLocal('2027-02-12T22:00:00+01:00', 'Europe/Berlin')).toBe('2027-02-12T22:00')
    expect(isoToZonedLocal('2027-02-12T22:00:00+01:00', 'Europe/London')).toBe('2027-02-12T21:00')
  })
})

describe('isValidTimeZone', () => {
  it('knows IANA zones', () => {
    expect(isValidTimeZone('Europe/London')).toBe(true)
    expect(isValidTimeZone('Nowhere/Town')).toBe(false)
    expect(isValidTimeZone('')).toBe(false)
  })
})
