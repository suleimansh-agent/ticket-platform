import { describe, expect, it } from 'vitest'
import { endOfDay, readDiscountForm, todayIn, validateDiscountForm } from './discountForm'

const context = { eventId: 'gig', timeZone: 'Europe/Berlin', now: new Date('2026-12-04T10:00:00Z') }
const values = { code: 'EARLY20', percentOff: '20', maxUses: '50', lastDay: '2027-01-31' }

describe('readDiscountForm', () => {
  it('trims the fields and puts the code in upper case', () => {
    expect(readDiscountForm({ code: ' early20 ', percentOff: ' 20', maxUses: '50 ', lastDay: '2027-01-31' })).toEqual(values)
  })
})

describe('validateDiscountForm', () => {
  it('builds the code, working until the end of its last day at the venue', () => {
    expect(validateDiscountForm(values, context)).toEqual({
      ok: true,
      discount: {
        eventId: 'gig',
        code: 'EARLY20',
        percentOff: 20,
        maxUses: 50,
        uses: 0,
        lastDay: '2027-01-31',
        // Midnight in Berlin (UTC+1 in winter).
        expiresAt: '2027-01-31T23:00:00.000Z',
        createdAt: '2026-12-04T10:00:00.000Z',
      },
    })
  })

  it('asks for every field', () => {
    const result = validateDiscountForm({ code: '', percentOff: '', maxUses: '', lastDay: '' }, context)
    expect(result.ok).toBe(false)
    expect(Object.keys(!result.ok ? result.errors : {}).sort()).toEqual(['code', 'lastDay', 'maxUses', 'percentOff'])
  })

  it.each([
    ['code', 'AB'],
    ['code', 'EARLY 20'],
    ['code', '-EARLY'],
    ['code', 'X'.repeat(33)],
    ['percentOff', '0'],
    ['percentOff', '101'],
    ['percentOff', '12.5'],
    ['percentOff', '-5'],
    ['maxUses', '0'],
    ['maxUses', '100001'],
    ['maxUses', '1e3'],
    ['lastDay', '2027-02-30'],
    ['lastDay', 'tomorrow'],
    ['lastDay', '2026-12-03'],
  ])('refuses %s = %j', (name, value) => {
    const result = validateDiscountForm({ ...values, [name]: value }, context)
    expect(result.ok).toBe(false)
    expect(!result.ok && Object.keys(result.errors)).toEqual([name])
  })

  it('accepts 100% off, a single use, codes with - and _, and today as the last day', () => {
    expect(validateDiscountForm({ code: 'FREE_VIP-1', percentOff: '100', maxUses: '1', lastDay: '2026-12-04' }, context).ok).toBe(true)
  })

  it("reads today in the venue's time zone", () => {
    // 23:30 UTC on Dec 3 is already Dec 4 in Berlin, but still Dec 3 in New York.
    const now = new Date('2026-12-03T23:30:00Z')
    expect(todayIn('Europe/Berlin', now)).toBe('2026-12-04')
    expect(validateDiscountForm({ ...values, lastDay: '2026-12-03' }, { ...context, now }).ok).toBe(false)
    expect(validateDiscountForm({ ...values, lastDay: '2026-12-03' }, { ...context, timeZone: 'America/New_York', now }).ok).toBe(true)
  })
})

describe('endOfDay', () => {
  it('is the next midnight in the time zone, across daylight saving changes', () => {
    expect(endOfDay('2027-07-15', 'Europe/Berlin')).toBe('2027-07-15T22:00:00.000Z')
    expect(endOfDay('2027-03-28', 'Europe/Berlin')).toBe('2027-03-28T22:00:00.000Z')
    expect(endOfDay('2027-12-31', 'UTC')).toBe('2028-01-01T00:00:00.000Z')
  })

  it('uses 01:00 where the day starts with a clock jump at midnight', () => {
    // Santiago moves its clocks forward at 00:00 on 2026-09-06, so that day starts at 01:00 (UTC-3).
    expect(endOfDay('2026-09-05', 'America/Santiago')).toBe('2026-09-06T04:00:00.000Z')
  })

  it('is null for a day that does not exist', () => {
    expect(endOfDay('2027-02-29', 'UTC')).toBeNull()
    expect(endOfDay('27-01-01', 'UTC')).toBeNull()
  })
})
