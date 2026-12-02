import { describe, expect, it, vi } from 'vitest'
import { InMemoryEventRepository } from '../data/InMemoryEventRepository'
import { InMemoryOrderRepository } from '../data/InMemoryOrderRepository'
import type { Event } from '../data/types'
import { placeOrder } from './placeOrder'

const gig: Event = {
  id: 'gig',
  name: 'Gig',
  description: 'A gig.',
  startsAt: '2027-01-01T20:00:00+01:00',
  timeZone: 'Europe/Berlin',
  venue: { name: 'Hall', city: 'Berlin', address: 'Street 1' },
  currency: 'EUR',
  ticketTypes: [
    { id: 'regular', name: 'Regular', priceCents: 2500, available: 10 },
    { id: 'vip', name: 'VIP', priceCents: 8000, available: 2 },
    { id: 'balcony', name: 'Balcony', priceCents: 1500, available: 0 },
  ],
}

function setup() {
  const events = new InMemoryEventRepository([gig])
  const orders = new InMemoryOrderRepository()
  const deps = { events, orders, newOrderId: () => 'TX-TEST2345', now: () => new Date('2026-12-02T12:00:00Z') }
  const available = async () =>
    Object.fromEntries((await events.getEvent('gig'))!.ticketTypes.map((t) => [t.id, t.available]))
  return { events, orders, deps, available }
}

const request = (overrides: Record<string, unknown> = {}) => ({
  eventId: 'gig',
  name: '  Ada Lovelace ',
  email: ' ada@example.com ',
  tickets: { regular: 2, vip: 1 },
  ...overrides,
})

describe('placeOrder', () => {
  it('stores the order with prices from the event and lowers the available counts', async () => {
    const { orders, deps, available } = setup()
    const result = await placeOrder(request(), deps)

    expect(result).toEqual({ ok: true, orderId: 'TX-TEST2345' })
    expect(await orders.getOrder('TX-TEST2345')).toEqual({
      id: 'TX-TEST2345',
      event: {
        id: 'gig',
        name: 'Gig',
        startsAt: gig.startsAt,
        timeZone: gig.timeZone,
        venue: gig.venue,
        currency: 'EUR',
      },
      buyer: { name: 'Ada Lovelace', email: 'ada@example.com' },
      lines: [
        { ticketTypeId: 'regular', name: 'Regular', unitPriceCents: 2500, quantity: 2 },
        { ticketTypeId: 'vip', name: 'VIP', unitPriceCents: 8000, quantity: 1 },
      ],
      totalCents: 13000,
      createdAt: '2026-12-02T12:00:00.000Z',
    })
    expect(await available()).toEqual({ regular: 8, vip: 1, balcony: 0 })
  })

  it('ignores types picked zero times', async () => {
    const { orders, deps } = setup()
    await placeOrder(request({ tickets: { regular: 1, vip: 0 } }), deps)
    expect((await orders.getOrder('TX-TEST2345'))?.lines.map((l) => l.ticketTypeId)).toEqual(['regular'])
  })

  it('refuses sold-out types and returns the current counts', async () => {
    const { orders, deps, available } = setup()
    const result = await placeOrder(request({ tickets: { regular: 1, balcony: 1 } }), deps)

    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/not enough tickets/) })
    expect(result.ok === false && result.ticketTypes?.map((t) => t.available)).toEqual([10, 2, 0])
    expect(await available()).toEqual({ regular: 10, vip: 2, balcony: 0 })
    expect(await orders.getOrder('TX-TEST2345')).toBeUndefined()
  })

  it('refuses more tickets than are left', async () => {
    const { deps } = setup()
    expect(await placeOrder(request({ tickets: { vip: 3 } }), deps)).toMatchObject({ ok: false })
  })

  it('stops selling once the last tickets are gone', async () => {
    const { deps, available } = setup()
    let n = 0
    const many = { ...deps, newOrderId: () => `TX-ORDER${++n}` }
    expect(await placeOrder(request({ tickets: { vip: 2 } }), many)).toMatchObject({ ok: true })
    expect(await placeOrder(request({ tickets: { vip: 1 } }), many)).toMatchObject({ ok: false })
    expect((await available()).vip).toBe(0)
  })

  it('refuses an empty order', async () => {
    const { deps } = setup()
    expect(await placeOrder(request({ tickets: {} }), deps)).toEqual({ ok: false, error: 'Choose at least one ticket.' })
    expect(await placeOrder(request({ tickets: { regular: 0 } }), deps)).toMatchObject({ ok: false })
  })

  it('enforces the per-type limit', async () => {
    const { deps } = setup()
    const result = await placeOrder(request({ tickets: { regular: 11 } }), deps)
    expect(result).toMatchObject({ ok: false, error: expect.stringMatching(/at most 10/) })
  })

  it('checks the buyer', async () => {
    const { deps } = setup()
    expect(await placeOrder(request({ name: ' ' }), deps)).toEqual({ ok: false, error: 'Enter your name.' })
    expect(await placeOrder(request({ email: 'nope' }), deps)).toMatchObject({ ok: false })
  })

  it('refuses unknown events and ticket types', async () => {
    const { deps } = setup()
    expect(await placeOrder(request({ eventId: 'nope' }), deps)).toEqual({
      ok: false,
      error: 'This event does not exist.',
    })
    expect(await placeOrder(request({ tickets: { ghost: 1 } }), deps)).toMatchObject({ ok: false })
  })

  it.each([
    ['nothing', undefined],
    ['an array', []],
    ['a missing email', { eventId: 'gig', name: 'Ada', tickets: { regular: 1 } }],
    ['tickets as an array', request({ tickets: [1] })],
    ['a fractional quantity', request({ tickets: { regular: 1.5 } })],
    ['a negative quantity', request({ tickets: { regular: -1, vip: 2 } })],
    ['a quantity as text', request({ tickets: { regular: '2' } })],
  ])('rejects a malformed request: %s', async (_, input) => {
    const { deps, available } = setup()
    expect(await placeOrder(input, deps)).toEqual({ ok: false, error: 'The order request is invalid.' })
    expect(await available()).toEqual({ regular: 10, vip: 2, balcony: 0 })
  })

  it('gives the tickets back when the order cannot be saved', async () => {
    const { orders, deps, available } = setup()
    vi.spyOn(orders, 'createOrder').mockRejectedValue(new Error('disk full'))
    await expect(placeOrder(request(), deps)).rejects.toThrow('disk full')
    expect(await available()).toEqual({ regular: 10, vip: 2, balcony: 0 })
  })
})
