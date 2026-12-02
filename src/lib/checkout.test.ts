import { describe, expect, it } from 'vitest'
import { countTickets, MAX_TICKETS_PER_TYPE, maxSelectable, totalCents, validateBuyer } from './checkout'

describe('validateBuyer', () => {
  it('accepts a name and a plausible email', () => {
    expect(validateBuyer({ name: ' Ada ', email: ' ada@example.com ' })).toEqual({})
  })

  it('requires a name', () => {
    expect(validateBuyer({ name: '   ', email: 'ada@example.com' })).toEqual({ name: 'Enter your name.' })
  })

  it('rejects overly long names', () => {
    expect(validateBuyer({ name: 'x'.repeat(101), email: 'ada@example.com' }).name).toMatch(/at most 100/)
  })

  it.each(['', 'ada', 'ada@example', 'ada @example.com', '@example.com'])('rejects the email %j', (email) => {
    expect(validateBuyer({ name: 'Ada', email }).email).toBeDefined()
  })
})

describe('maxSelectable', () => {
  it('is capped by what is left and by the per-order limit', () => {
    expect(maxSelectable({ available: 3 })).toBe(3)
    expect(maxSelectable({ available: 500 })).toBe(MAX_TICKETS_PER_TYPE)
    expect(maxSelectable({ available: 0 })).toBe(0)
  })
})

describe('totals', () => {
  const types = [
    { id: 'regular', priceCents: 2500 },
    { id: 'vip', priceCents: 8000 },
  ]

  it('adds up price times quantity, ignoring unknown ids', () => {
    expect(totalCents(types, { regular: 2, vip: 1, ghost: 5 })).toBe(13000)
    expect(totalCents(types, {})).toBe(0)
  })

  it('counts tickets', () => {
    expect(countTickets({ regular: 2, vip: 1 })).toBe(3)
  })
})
