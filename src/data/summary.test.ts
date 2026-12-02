import { describe, expect, it } from 'vitest'
import { sampleEvents } from './sampleEvents'
import { isSoldOut, lowestPriceCents, toEventSummary } from './summary'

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

  it('skips sold-out ticket types', () => {
    expect(
      lowestPriceCents({
        ticketTypes: [
          { id: 'cheap', name: 'Cheap', priceCents: 500, available: 0 },
          { id: 'b', name: 'B', priceCents: 1900, available: 3 },
          { id: 'c', name: 'C', priceCents: 1200, available: 1 },
        ],
      }),
    ).toBe(1200)
  })

  it('returns null when every ticket type is sold out', () => {
    expect(
      lowestPriceCents({
        ticketTypes: [
          { id: 'a', name: 'A', priceCents: 500, available: 0 },
          { id: 'b', name: 'B', priceCents: 900, available: 0 },
        ],
      }),
    ).toBeNull()
  })
})

describe('isSoldOut', () => {
  it('is true only when there are ticket types and none has tickets left', () => {
    expect(isSoldOut({ ticketTypes: [{ id: 'a', name: 'A', priceCents: 500, available: 0 }] })).toBe(true)
    expect(isSoldOut({ ticketTypes: [{ id: 'a', name: 'A', priceCents: 500, available: 1 }] })).toBe(false)
    expect(isSoldOut({ ticketTypes: [] })).toBe(false)
  })
})

describe('toEventSummary', () => {
  it('keeps list fields and drops the rest', () => {
    const summary = toEventSummary(sampleEvents[1]!)
    expect(summary).toMatchObject({ id: 'frontend-summit-2027', priceFromCents: 7900, soldOut: false, currency: 'GBP' })
    expect(summary).not.toHaveProperty('description')
    expect(summary).not.toHaveProperty('ticketTypes')
  })
})

describe('toEventSummary for a seated event', () => {
  it('leaves the seat map and the taken seats out', () => {
    const event = sampleEvents.find((e) => e.venue.seatMap)!
    const summary = toEventSummary(event)
    expect(summary.venue).toEqual({ name: event.venue.name, city: event.venue.city, address: event.venue.address })
    expect(summary).not.toHaveProperty('takenSeatIds')
  })
})
