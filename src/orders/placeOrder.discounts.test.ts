import { describe, expect, it } from 'vitest'
import { InMemoryDiscountRepository } from '../data/InMemoryDiscountRepository'
import { InMemoryEventRepository } from '../data/InMemoryEventRepository'
import { InMemoryOrderRepository } from '../data/InMemoryOrderRepository'
import type { DiscountCode, Event } from '../data/types'
import { seatedEvent } from '../test/seatedEvent'
import { checkDiscountCode } from './checkDiscount'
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
  ],
}

const early20: DiscountCode = {
  eventId: 'gig',
  code: 'EARLY20',
  percentOff: 20,
  maxUses: 50,
  uses: 0,
  lastDay: '2026-12-31',
  expiresAt: '2026-12-31T23:00:00.000Z',
  createdAt: '2026-12-01T10:00:00.000Z',
}

function setup(codes: DiscountCode[] = [early20], events: Event[] = [gig]) {
  const discounts = new InMemoryDiscountRepository(codes)
  const orders = new InMemoryOrderRepository()
  const eventRepo = new InMemoryEventRepository(events)
  let n = 0
  const deps = {
    events: eventRepo,
    orders,
    discounts,
    newOrderId: () => `TX-TEST000${++n}`,
    now: () => new Date('2026-12-10T12:00:00Z'),
  }
  const uses = async (code = 'EARLY20', eventId = 'gig') => (await discounts.getCode(eventId, code))?.uses
  return { discounts, orders, events: eventRepo, deps, uses }
}

const request = (overrides: Record<string, unknown> = {}) => ({
  eventId: 'gig',
  name: 'Ada Lovelace',
  email: 'ada@example.com',
  tickets: { regular: 2, vip: 1 },
  discountCode: 'EARLY20',
  ...overrides,
})

describe('placeOrder with a discount code', () => {
  it('takes the percent off the total, records the discount on the order and counts one use', async () => {
    const { orders, deps, uses } = setup()
    expect(await placeOrder(request(), deps)).toEqual({ ok: true, orderId: 'TX-TEST0001' })
    const order = await orders.getOrder('TX-TEST0001')
    // 2 × 25 + 80 = 130, minus 20%.
    expect(order?.discount).toEqual({ code: 'EARLY20', percentOff: 20, amountCents: 2600 })
    expect(order?.totalCents).toBe(10400)
    expect(order?.lines.map((l) => l.unitPriceCents)).toEqual([2500, 8000])
    expect(await uses()).toBe(1)
  })

  it('accepts the code in any case and with spaces around', async () => {
    const { orders, deps } = setup()
    await placeOrder(request({ discountCode: '  early20 ' }), deps)
    expect((await orders.getOrder('TX-TEST0001'))?.discount?.code).toBe('EARLY20')
  })

  it('rounds the discount to the nearest cent', async () => {
    const { orders, deps } = setup([{ ...early20, percentOff: 15 }])
    // 15% of 25.00 is 3.75; of 3 × 25.00 + 80 = 155.00 it is 23.25.
    await placeOrder(request({ tickets: { regular: 3, vip: 1 } }), deps)
    expect((await orders.getOrder('TX-TEST0001'))?.totalCents).toBe(13175)
  })

  it('works for seats too', async () => {
    const event = seatedEvent()
    const { orders, deps } = setup([{ ...early20, eventId: event.id }], [event])
    const seat = event.venue.seatMap!.sections[0]!.rows[0]!.seats[0]!
    const price = event.ticketTypes.find((t) => t.id === seat.ticketTypeId)!.priceCents
    const result = await placeOrder(request({ eventId: event.id, tickets: undefined, seats: [seat.id] }), deps)
    expect(result.ok).toBe(true)
    expect((await orders.getOrder('TX-TEST0001'))?.totalCents).toBe(price - Math.round(price * 0.2))
  })

  it('places an order at full price without a code, or with an empty one', async () => {
    const { orders, deps, uses } = setup()
    await placeOrder(request({ discountCode: undefined }), deps)
    await placeOrder(request({ discountCode: '  ' }), deps)
    for (const id of ['TX-TEST0001', 'TX-TEST0002']) {
      const order = await orders.getOrder(id)
      expect(order?.totalCents).toBe(13000)
      expect(order).not.toHaveProperty('discount')
    }
    expect(await uses()).toBe(0)
  })

  it('refuses an unknown, expired or used-up code, buying nothing', async () => {
    const { orders, events, deps } = setup([
      early20,
      { ...early20, code: 'OLD', expiresAt: '2026-12-01T00:00:00.000Z' },
      { ...early20, code: 'GONE', uses: 50 },
      { ...early20, code: 'OTHER', eventId: 'another-event' },
    ])
    const refusals = {
      NOPE: 'This discount code doesn’t exist for this event. Check the spelling.',
      OTHER: 'This discount code doesn’t exist for this event. Check the spelling.',
      OLD: 'This discount code has expired.',
      GONE: 'This discount code has been used up.',
    }
    for (const [code, error] of Object.entries(refusals)) {
      expect(await placeOrder(request({ discountCode: code }), deps)).toEqual({ ok: false, error, discountRejected: true })
    }
    expect(await orders.listOrdersByEvent('gig')).toEqual([])
    expect((await events.getEvent('gig'))?.ticketTypes.map((t) => t.available)).toEqual([10, 2])
  })

  it('lets the last use go to only one of two orders placed at once', async () => {
    const { orders, deps, uses } = setup([{ ...early20, maxUses: 1 }])
    const results = await Promise.all([placeOrder(request(), deps), placeOrder(request(), deps)])
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(results.find((r) => !r.ok)).toMatchObject({ discountRejected: true })
    expect(await orders.listOrdersByEvent('gig')).toHaveLength(1)
    expect(await uses()).toBe(1)
  })

  it('gives the use back when the tickets are gone', async () => {
    const { deps, uses } = setup()
    const result = await placeOrder(request({ tickets: { vip: 3 } }), deps)
    expect(result).toMatchObject({ ok: false })
    expect(await uses()).toBe(0)
  })

  it('gives the use and the tickets back when the order cannot be stored', async () => {
    const { orders, events, deps, uses } = setup()
    orders.createOrder = async () => {
      throw new Error('disk full')
    }
    await expect(placeOrder(request(), deps)).rejects.toThrow('disk full')
    expect(await uses()).toBe(0)
    expect((await events.getEvent('gig'))?.ticketTypes.map((t) => t.available)).toEqual([10, 2])
  })

  it('refuses a code that is not text, or is very long', async () => {
    const { deps } = setup()
    expect(await placeOrder(request({ discountCode: 20 }), deps)).toEqual({ ok: false, error: 'The order request is invalid.' })
    expect(await placeOrder(request({ discountCode: 'A'.repeat(65) }), deps)).toEqual({ ok: false, error: 'The order request is invalid.' })
  })
})

describe('checkDiscountCode', () => {
  const now = () => new Date('2026-12-10T12:00:00Z')

  it('says what a working code takes off, without using it', async () => {
    const discounts = new InMemoryDiscountRepository([early20])
    expect(await checkDiscountCode('gig', ' early20', { discounts, now })).toEqual({ ok: true, code: 'EARLY20', percentOff: 20 })
    expect((await discounts.getCode('gig', 'EARLY20'))?.uses).toBe(0)
  })

  it('explains why a code does not work', async () => {
    const discounts = new InMemoryDiscountRepository([
      { ...early20, code: 'OLD', expiresAt: '2026-12-10T12:00:00.000Z' },
      { ...early20, code: 'GONE', uses: 50 },
    ])
    expect(await checkDiscountCode('gig', 'OLD', { discounts, now })).toEqual({ ok: false, error: 'This discount code has expired.' })
    expect(await checkDiscountCode('gig', 'GONE', { discounts, now })).toEqual({ ok: false, error: 'This discount code has been used up.' })
    expect(await checkDiscountCode('gig', 'NOPE', { discounts, now })).toMatchObject({ ok: false })
    expect(await checkDiscountCode('gig', '', { discounts, now })).toEqual({ ok: false, error: 'Enter a discount code.' })
    expect(await checkDiscountCode(null, 'OLD', { discounts, now })).toMatchObject({ ok: false })
  })
})
