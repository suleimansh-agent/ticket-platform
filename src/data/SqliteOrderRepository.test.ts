// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { openDatabase } from './database'
import { SqliteOrderRepository } from './SqliteOrderRepository'
import type { Order } from './types'

const order: Order = {
  id: 'TX-TEST0001',
  event: {
    id: 'gig',
    name: 'Gig',
    startsAt: '2027-01-01T20:00:00+00:00',
    timeZone: 'UTC',
    venue: { name: 'Hall', city: 'Town', address: 'Street 1' },
    currency: 'EUR',
  },
  buyer: { name: 'Ada', email: 'ada@example.com' },
  lines: [{ ticketTypeId: 'a', name: 'A', unitPriceCents: 100, quantity: 2 }],
  totalCents: 200,
  createdAt: '2026-12-01T12:00:00.000Z',
}

describe('SqliteOrderRepository', () => {
  it('stores orders and refuses a duplicate id', async () => {
    const repo = new SqliteOrderRepository(openDatabase(':memory:'))
    await repo.createOrder(order)
    expect(await repo.getOrder(order.id)).toEqual(order)
    expect(await repo.getOrder('TX-NOPE')).toBeUndefined()
    await expect(repo.createOrder(order)).rejects.toThrow('already exists')
  })
})
