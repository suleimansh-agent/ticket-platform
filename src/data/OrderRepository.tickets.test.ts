// @vitest-environment node
// Finding a buyer's orders and checking them in, for both stores.
import { describe, expect, it } from 'vitest'
import { openDatabase } from './database'
import { InMemoryOrderRepository } from './InMemoryOrderRepository'
import type { OrderRepository } from './OrderRepository'
import { SqliteOrderRepository } from './SqliteOrderRepository'
import type { Order } from './types'

function order(id: string, email: string, createdAt: string, eventId = 'gig'): Order {
  return {
    id,
    event: {
      id: eventId,
      name: 'Gig',
      startsAt: '2027-01-01T20:00:00+00:00',
      timeZone: 'UTC',
      venue: { name: 'Hall', city: 'Town', address: 'Street 1' },
      currency: 'EUR',
    },
    buyer: { name: 'Ada', email },
    lines: [{ ticketTypeId: 'a', name: 'A', unitPriceCents: 100, quantity: 2 }],
    totalCents: 200,
    createdAt,
  }
}

const stores: [string, () => OrderRepository][] = [
  ['SqliteOrderRepository', () => new SqliteOrderRepository(openDatabase(':memory:'))],
  ['InMemoryOrderRepository', () => new InMemoryOrderRepository()],
]

describe.each(stores)('%s', (_, makeRepo) => {
  it('lists the orders of one email, ignoring case, newest first', async () => {
    const repo = makeRepo()
    await repo.createOrder(order('TX-AAAAAAA1', 'ada@example.com', '2026-12-01T10:00:00.000Z'))
    await repo.createOrder(order('TX-AAAAAAA2', 'someone@example.com', '2026-12-02T10:00:00.000Z'))
    await repo.createOrder(order('TX-AAAAAAA3', 'Ada@Example.com', '2026-12-03T10:00:00.000Z'))
    await repo.createOrder(order('TX-AAAAAAA4', 'ada@example.com', '2026-11-30T10:00:00.000Z'))

    const found = await repo.listOrdersByEmail(' ADA@example.COM ')
    expect(found.map((o) => o.id)).toEqual(['TX-AAAAAAA3', 'TX-AAAAAAA1', 'TX-AAAAAAA4'])
    expect(found[0]).toEqual(order('TX-AAAAAAA3', 'Ada@Example.com', '2026-12-03T10:00:00.000Z'))
    expect(await repo.listOrdersByEmail('nobody@example.com')).toEqual([])
  })

  it('checks an order in once, then reports when it was used', async () => {
    const repo = makeRepo()
    await repo.createOrder(order('TX-AAAAAAA1', 'ada@example.com', '2026-12-01T10:00:00.000Z'))
    const first = new Date('2027-01-01T19:30:00.000Z')

    const checkedIn = await repo.checkIn('TX-AAAAAAA1', 'gig', first)
    expect(checkedIn).toEqual({
      status: 'checked-in',
      order: { ...order('TX-AAAAAAA1', 'ada@example.com', '2026-12-01T10:00:00.000Z'), checkedInAt: first.toISOString() },
    })

    const again = await repo.checkIn('TX-AAAAAAA1', 'gig', new Date('2027-01-01T19:45:00.000Z'))
    expect(again.status).toBe('already-checked-in')
    expect(again.status === 'already-checked-in' && again.order.checkedInAt).toBe(first.toISOString())

    // The time is kept on the order wherever it is read.
    expect((await repo.getOrder('TX-AAAAAAA1'))?.checkedInAt).toBe(first.toISOString())
    expect((await repo.listOrdersByEmail('ada@example.com'))[0].checkedInAt).toBe(first.toISOString())
  })

  it('does not check in unknown orders or orders for another event', async () => {
    const repo = makeRepo()
    await repo.createOrder(order('TX-AAAAAAA1', 'ada@example.com', '2026-12-01T10:00:00.000Z', 'other-gig'))
    expect(await repo.checkIn('TX-NOPENOPE', 'gig', new Date())).toEqual({ status: 'not-found' })
    expect(await repo.checkIn('TX-AAAAAAA1', 'gig', new Date())).toEqual({ status: 'other-event' })
    expect((await repo.getOrder('TX-AAAAAAA1'))?.checkedInAt).toBeUndefined()
  })

  it('lets only one of two simultaneous check-ins through', async () => {
    const repo = makeRepo()
    await repo.createOrder(order('TX-AAAAAAA1', 'ada@example.com', '2026-12-01T10:00:00.000Z'))
    const results = await Promise.all([
      repo.checkIn('TX-AAAAAAA1', 'gig', new Date('2027-01-01T19:30:00.000Z')),
      repo.checkIn('TX-AAAAAAA1', 'gig', new Date('2027-01-01T19:30:01.000Z')),
    ])
    expect(results.map((r) => r.status).sort()).toEqual(['already-checked-in', 'checked-in'])
  })
})

describe('SqliteOrderRepository check-ins', () => {
  it('keeps the check-in when the same database is opened again', async () => {
    const db = openDatabase(':memory:')
    await new SqliteOrderRepository(db).createOrder(order('TX-AAAAAAA1', 'ada@example.com', '2026-12-01T10:00:00.000Z'))
    await new SqliteOrderRepository(db).checkIn('TX-AAAAAAA1', 'gig', new Date('2027-01-01T19:30:00.000Z'))
    const result = await new SqliteOrderRepository(db).checkIn('TX-AAAAAAA1', 'gig', new Date())
    expect(result.status).toBe('already-checked-in')
  })
})
