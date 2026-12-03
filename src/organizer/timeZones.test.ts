import { describe, expect, it } from 'vitest'
import { describeTimeZones, findTimeZone, formatOffset, searchTimeZones, timeZoneOptions } from './timeZones'

const winter = new Date('2027-01-15T12:00:00Z')
const summer = new Date('2027-07-15T12:00:00Z')
const all = describeTimeZones(timeZoneOptions(), winter)
const cities = (query: string) => searchTimeZones(all, query).map((o) => o.city)

describe('formatOffset', () => {
  it('writes whole and partial hours, east and west of UTC', () => {
    expect(formatOffset(60)).toBe('UTC+1')
    expect(formatOffset(330)).toBe('UTC+5:30')
    expect(formatOffset(-210)).toBe('UTC-3:30')
    expect(formatOffset(0)).toBe('UTC+0')
  })
})

describe('describeTimeZones', () => {
  it('names a zone by its city and region, with its offset on the given day', () => {
    const [berlin] = describeTimeZones(['Europe/Berlin'], winter)
    expect(berlin).toMatchObject({ id: 'Europe/Berlin', city: 'Berlin', region: 'Europe', offset: 'UTC+1', label: 'Berlin (UTC+1)' })
    expect(describeTimeZones(['Europe/Berlin'], summer)[0]!.label).toBe('Berlin (UTC+2)')
    expect(describeTimeZones(['America/New_York'], winter)[0]).toMatchObject({ city: 'New York', region: 'America', offset: 'UTC-5' })
    expect(describeTimeZones(['America/Argentina/San_Juan'], winter)[0]).toMatchObject({ city: 'San Juan', region: 'America / Argentina' })
    expect(describeTimeZones(['UTC'], winter)[0]).toMatchObject({ city: 'UTC', region: '', label: 'UTC' })
  })

  it('shows the current name of a renamed zone and keeps its ID', () => {
    const names = Object.fromEntries(
      describeTimeZones(
        ['Asia/Calcutta', 'Europe/Kiev', 'Asia/Saigon', 'Asia/Rangoon', 'Asia/Katmandu', 'America/Godthab', 'Pacific/Truk', 'Atlantic/Faeroe', 'America/Buenos_Aires'],
        winter,
      ).map((o) => [o.id, o.city]),
    )
    expect(names).toEqual({
      'Asia/Calcutta': 'Kolkata',
      'Europe/Kiev': 'Kyiv',
      'Asia/Saigon': 'Ho Chi Minh',
      'Asia/Rangoon': 'Yangon',
      'Asia/Katmandu': 'Kathmandu',
      'America/Godthab': 'Nuuk',
      'Pacific/Truk': 'Chuuk',
      'Atlantic/Faeroe': 'Faroe',
      'America/Buenos_Aires': 'Buenos Aires',
    })
  })

  it('orders zones west to east, then by city, and leaves out unknown IDs', () => {
    const ids = describeTimeZones(['Europe/Paris', 'Asia/Tokyo', 'Nowhere/Land', 'America/Chicago', 'Europe/Berlin'], winter).map((o) => o.id)
    expect(ids).toEqual(['America/Chicago', 'Europe/Berlin', 'Europe/Paris', 'Asia/Tokyo'])
  })

  it('offers no outdated name from the runtime’s own list', () => {
    const shown = all.map((o) => o.city)
    for (const old of ['Calcutta', 'Kiev', 'Saigon', 'Rangoon', 'Katmandu', 'Godthab', 'Truk', 'Faeroe']) expect(shown).not.toContain(old)
    expect(shown).toEqual(expect.arrayContaining(['Kolkata', 'Kyiv', 'UTC']))
  })
})

describe('findTimeZone', () => {
  it('finds a zone by the listed ID or by its other name', () => {
    const options = describeTimeZones(['Asia/Calcutta', 'Europe/Kyiv', 'Europe/Berlin'], winter)
    expect(findTimeZone(options, 'Asia/Calcutta')?.id).toBe('Asia/Calcutta')
    expect(findTimeZone(options, 'Asia/Kolkata')?.id).toBe('Asia/Calcutta')
    expect(findTimeZone(options, 'Europe/Kiev')?.id).toBe('Europe/Kyiv')
    expect(findTimeZone(options, 'Europe/Paris')).toBeUndefined()
    expect(findTimeZone(options, '')).toBeUndefined()
  })
})

describe('searchTimeZones', () => {
  it('gives every zone for an empty search', () => {
    expect(searchTimeZones(all, '  ')).toHaveLength(all.length)
  })

  it('puts cities that start with the text first', () => {
    expect(cities('berl')[0]).toBe('Berlin')
    expect(cities('new y')[0]).toBe('New York')
    expect(cities('PARIS')).toEqual(['Paris'])
  })

  it('finds a renamed zone by its current and by its old name', () => {
    expect(cities('kolk')).toEqual(['Kolkata'])
    expect(cities('calcutta')).toEqual(['Kolkata'])
    expect(cities('kyiv')).toEqual(['Kyiv'])
    expect(cities('kiev')).toEqual(['Kyiv'])
  })

  it('ignores accents, case and punctuation', () => {
    expect(cities('port au prince')).toEqual(['Port-au-Prince'])
    expect(cities('são paulo')).toEqual(['Sao Paulo'])
    expect(cities('ho_chi')).toEqual(['Ho Chi Minh'])
  })

  it('finds zones by region and by a later word of the city', () => {
    expect(cities('australia')).toContain('Sydney')
    expect(cities('angeles')).toEqual(['Los Angeles'])
    expect(cities('argentina')).toContain('Buenos Aires')
  })

  it('finds zones by UTC offset, the exact offset first', () => {
    const plusOne = searchTimeZones(all, 'utc+1')
    expect(plusOne[0]!.offset).toBe('UTC+1')
    expect(plusOne.map((o) => o.city)).toContain('Berlin')
    expect(plusOne.filter((o) => o.offset === 'UTC+1').length).toBe(plusOne.findIndex((o) => o.offset !== 'UTC+1'))
    expect(cities('GMT +5:30')).toContain('Kolkata')
    expect(cities('+05:30')).toContain('Kolkata')
    expect(searchTimeZones(all, '-3:30').every((o) => o.offset === 'UTC-3:30')).toBe(true)
  })

  it('gives nothing when nothing matches', () => {
    expect(cities('atlantis')).toEqual([])
  })
})
