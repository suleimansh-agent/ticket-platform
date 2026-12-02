import { describe, expect, it, vi } from 'vitest'
import { InMemoryEventRepository } from '../data/InMemoryEventRepository'
import { InMemoryOrderRepository } from '../data/InMemoryOrderRepository'
import { sampleEvents } from '../data/sampleEvents'
import { seatedEvent } from '../test/seatedEvent'
import { placeOrder } from './placeOrder'

function setup() {
  const events = new InMemoryEventRepository([seatedEvent(), sampleEvents[0]!])
  const orders = new InMemoryOrderRepository()
  let n = 0
  const deps = { events, orders, newOrderId: () => `TX-SEATS00${++n}`, now: () => new Date('2026-12-03T12:00:00Z') }
  const taken = async () => (await events.getEvent('recital'))!.takenSeatIds
  return { events, orders, deps, taken }
}

const request = (overrides: Record<string, unknown> = {}) => ({
  eventId: 'recital',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  seats: ['stalls-B-1', 'stalls-A-3', 'balcony-A-2'],
  ...overrides,
})

describe('placeOrder with seats', () => {
  it('sells the seats and stores them on the order, priced by their ticket types', async () => {
    const { orders, deps, taken } = setup()
    expect(await placeOrder(request(), deps)).toEqual({ ok: true, orderId: 'TX-SEATS001' })

    const order = (await orders.getOrder('TX-SEATS001'))!
    expect(order.event.venue).toEqual({ name: 'Small Hall', city: 'Vienna', address: 'Street 2' })
    expect(order.lines).toEqual([
      {
        ticketTypeId: 'vip',
        name: 'VIP',
        unitPriceCents: 8000,
        quantity: 1,
        seats: [{ id: 'stalls-A-3', label: 'Stalls, row A, seat 3' }],
      },
      {
        ticketTypeId: 'regular',
        name: 'Regular',
        unitPriceCents: 3000,
        quantity: 2,
        seats: [
          { id: 'stalls-B-1', label: 'Stalls, row B, seat 1' },
          { id: 'balcony-A-2', label: 'Balcony, row A, seat 2' },
        ],
      },
    ])
    expect(order.totalCents).toBe(14000)
    expect(await taken()).toEqual(['stalls-A-2', 'stalls-B-1', 'stalls-A-3', 'balcony-A-2'])
  })

  it('refuses a taken seat, names it, and returns the seats taken now', async () => {
    const { orders, deps, taken } = setup()
    const result = await placeOrder(request({ seats: ['stalls-A-1', 'stalls-A-2'] }), deps)
    expect(result).toEqual({
      ok: false,
      error: 'Sorry, someone else just bought this seat: Stalls, row A, seat 2. Please pick another one.',
      ticketTypes: expect.any(Array),
      takenSeatIds: ['stalls-A-2'],
    })
    expect(await taken()).toEqual(['stalls-A-2'])
    expect(await orders.getOrder('TX-SEATS001')).toBeUndefined()
  })

  it('sells a seat to only one of two buyers', async () => {
    const { deps } = setup()
    const results = await Promise.all([
      placeOrder(request({ seats: ['stalls-B-2'] }), deps),
      placeOrder(request({ name: 'Grace Hopper', seats: ['stalls-B-2', 'stalls-B-3'] }), deps),
    ])
    expect(results.map((r) => r.ok)).toEqual([true, false])
    expect(results[1]).toMatchObject({ error: expect.stringMatching(/Stalls, row B, seat 2/) })
  })

  it('refuses seats that are not on the map', async () => {
    const { deps } = setup()
    expect(await placeOrder(request({ seats: ['stalls-Z-1'] }), deps)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/does not exist/),
    })
  })

  it('asks for seats on a seated event and quantities on the others', async () => {
    const { deps } = setup()
    expect(await placeOrder(request({ seats: undefined, tickets: { regular: 1 } }), deps)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/pick yours on the seat map/),
    })
    expect(await placeOrder(request({ eventId: sampleEvents[0]!.id }), deps)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/no seat map/),
    })
  })

  it('refuses an empty pick and more than 10 seats', async () => {
    const { deps } = setup()
    expect(await placeOrder(request({ seats: [] }), deps)).toEqual({ ok: false, error: 'Choose at least one seat.' })
    const eleven = Array.from({ length: 11 }, (_, i) => `seat-${i}`)
    expect(await placeOrder(request({ seats: eleven }), deps)).toMatchObject({
      ok: false,
      error: expect.stringMatching(/at most 10 seats/),
    })
  })

  it.each([
    ['both seats and tickets', request({ tickets: { regular: 1 } })],
    ['neither seats nor tickets', request({ seats: undefined })],
    ['seats as an object', request({ seats: { 'stalls-A-1': true } })],
    ['a seat id that is not text', request({ seats: [1] })],
    ['an empty seat id', request({ seats: [''] })],
    ['the same seat twice', request({ seats: ['stalls-A-1', 'stalls-A-1'] })],
  ])('rejects a malformed request: %s', async (_, input) => {
    const { deps, taken } = setup()
    expect(await placeOrder(input, deps)).toEqual({ ok: false, error: 'The order request is invalid.' })
    expect(await taken()).toEqual(['stalls-A-2'])
  })

  it('gives the seats back when the order cannot be saved', async () => {
    const { orders, deps, taken } = setup()
    vi.spyOn(orders, 'createOrder').mockRejectedValue(new Error('disk full'))
    await expect(placeOrder(request(), deps)).rejects.toThrow('disk full')
    expect(await taken()).toEqual(['stalls-A-2'])
  })
})
