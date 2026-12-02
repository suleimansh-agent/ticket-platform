import { describe, expect, it } from 'vitest'
import { InMemoryOrderRepository } from './InMemoryOrderRepository'
import type { Order } from './types'

const order: Order = {
  id: 'TX-AAAA2222',
  event: {
    id: 'gig',
    name: 'Gig',
    startsAt: '2027-01-01T20:00:00Z',
    timeZone: 'UTC',
    venue: { name: 'Hall', city: 'Town', address: 'Street 1' },
    currency: 'EUR',
  },
  buyer: { name: 'Ada', email: 'ada@example.com' },
  lines: [{ ticketTypeId: 'regular', name: 'Regular', unitPriceCents: 1000, quantity: 2 }],
  totalCents: 2000,
  createdAt: '2026-12-01T10:00:00.000Z',
}

describe('InMemoryOrderRepository', () => {
  it('stores orders and finds them by id', async () => {
    const repo = new InMemoryOrderRepository()
    await repo.createOrder(order)
    expect(await repo.getOrder(order.id)).toEqual(order)
    expect(await repo.getOrder('TX-OTHER')).toBeUndefined()
  })

  it('refuses a second order with the same id', async () => {
    const repo = new InMemoryOrderRepository()
    await repo.createOrder(order)
    await expect(repo.createOrder({ ...order, totalCents: 1 })).rejects.toThrow('already exists')
    expect((await repo.getOrder(order.id))?.totalCents).toBe(2000)
  })

  it('does not leak internal state through returned objects', async () => {
    const repo = new InMemoryOrderRepository()
    await repo.createOrder(order)
    const fetched = (await repo.getOrder(order.id))!
    fetched.buyer.name = 'Mutated'
    expect((await repo.getOrder(order.id))?.buyer.name).toBe('Ada')
  })
})
