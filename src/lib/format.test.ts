import { describe, expect, it } from 'vitest'
import { formatEventDate, formatPrice } from './format'

describe('formatPrice', () => {
  it('formats minor units in the given currency', () => {
    expect(formatPrice(2500, 'EUR')).toBe('€25.00')
    expect(formatPrice(19900, 'GBP')).toBe('£199.00')
    expect(formatPrice(0, 'USD')).toBe('$0.00')
  })
})

describe('formatEventDate', () => {
  it("shows the time in the venue's time zone", () => {
    // 21:00 UTC is 22:00 in Berlin (winter time) and 16:00 in New York.
    expect(formatEventDate('2027-02-12T21:00:00Z', 'Europe/Berlin')).toMatch(/Fri, Feb 12, 2027.*10:00\s?PM/)
    expect(formatEventDate('2027-02-12T21:00:00Z', 'America/New_York')).toMatch(/Fri, Feb 12, 2027.*4:00\s?PM/)
  })
})
