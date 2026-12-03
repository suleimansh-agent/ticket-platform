// @vitest-environment node
// Listing an event's orders for its Sales page, for both stores.
import { describe, expect, it } from 'vitest'
import { plainOrder } from '../test/orders'
import { openDatabase } from './database'
import { InMemoryOrderRepository } from './InMemoryOrderRepository'
import type { OrderRepository } from './OrderRepository'
import { SqliteOrderRepository } from './SqliteOrderRepository'
import type { Order } from './types'

function order(id: string, eventId: string, createdAt: string): Order {
  return plainOrder({ id, event: { ...plainOrder().event, id: eventId }, createdAt })
}

const stores: [string, () => OrderRepository][] = [
  ['SqliteOrderRepository', () => new SqliteOrderRepository(openDatabase(':memory:'))],
  ['InMemoryOrderRepository', () => new InMemoryOrderRepository()],
]

describe.each(stores)('%s', (_, makeRepo) => {
  it("lists one event's orders, newest first, with their check-ins", async () => {
    const repo = makeRepo()
    await repo.createOrder(order('TX-AAAAAAA1', 'gig', '2026-12-01T10:00:00.000Z'))
    await repo.createOrder(order('TX-AAAAAAA2', 'other', '2026-12-02T10:00:00.000Z'))
    await repo.createOrder(order('TX-AAAAAAA3', 'gig', '2026-12-03T10:00:00.000Z'))
    await repo.createOrder(order('TX-AAAAAAA4', 'gig', '2026-12-03T10:00:00.000Z'))
    await repo.checkIn('TX-AAAAAAA1', 'gig', new Date('2027-01-01T19:00:00.000Z'))

    const listed = await repo.listOrdersByEvent('gig')
    // Placed in the same instant: the later one first.
    expect(listed.map((o) => o.id)).toEqual(['TX-AAAAAAA4', 'TX-AAAAAAA3', 'TX-AAAAAAA1'])
    expect(listed[2]!.checkedInAt).toBe('2027-01-01T19:00:00.000Z')
    expect(listed[0]!.checkedInAt).toBeUndefined()
    expect(listed[0]).toEqual(order('TX-AAAAAAA4', 'gig', '2026-12-03T10:00:00.000Z'))
  })

  it('lists nothing for an event without orders', async () => {
    const repo = makeRepo()
    await repo.createOrder(order('TX-AAAAAAA1', 'gig', '2026-12-01T10:00:00.000Z'))
    expect(await repo.listOrdersByEvent('nope')).toEqual([])
  })
})
