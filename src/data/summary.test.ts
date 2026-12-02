import { describe, expect, it } from 'vitest'
import { sampleEvents } from './sampleEvents'
import { lowestPriceCents, toEventSummary } from './summary'

describe('lowestPriceCents', () => {
  it('returns the cheapest ticket price', () => {
    expect(
      lowestPriceCents({
        ticketTypes: [
          { id: 'a', name: 'A', priceCents: 1900, available: 5 },
          { id: 'b', name: 'B', priceCents: 900, available: 5 },
        ],
      }),
    ).toBe(900)
  })

  it('returns null when there are no tickets', () => {
    expect(lowestPriceCents({ ticketTypes: [] })).toBeNull()
  })
})

describe('toEventSummary', () => {
  it('keeps list fields and drops the rest', () => {
    const summary = toEventSummary(sampleEvents[1]!)
    expect(summary).toMatchObject({ id: 'frontend-summit-2027', priceFromCents: 7900, currency: 'GBP' })
    expect(summary).not.toHaveProperty('description')
    expect(summary).not.toHaveProperty('ticketTypes')
  })
})
