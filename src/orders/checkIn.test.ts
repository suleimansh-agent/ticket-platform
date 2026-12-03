import { describe, expect, it } from 'vitest'
import { InMemoryOrderRepository } from '../data/InMemoryOrderRepository'
import type { Order } from '../data/types'
import { checkInOrder } from './checkIn'

const order: Order = {
  id: 'TX-7K3P9QAB',
  event: {
    id: 'gig',
    name: 'Gig',
    startsAt: '2027-01-01T20:00:00+00:00',
    timeZone: 'UTC',
    venue: { name: 'Hall', city: 'Town', address: 'Street 1' },
    currency: 'EUR',
  },
  buyer: { name: 'Ada Lovelace', email: 'ada@example.com' },
  lines: [{ ticketTypeId: 'a', name: 'Regular', unitPriceCents: 100, quantity: 2 }],
  totalCents: 200,
  createdAt: '2026-12-01T12:00:00.000Z',
}

async function setup() {
  const orders = new InMemoryOrderRepository()
  await orders.createOrder(order)
  let time = new Date('2027-01-01T19:30:00.000Z')
  const now = () => time
  return { orders, now, setTime: (iso: string) => (time = new Date(iso)) }
}

describe('checkInOrder', () => {
  it('checks an order in, and a second try says when it was used', async () => {
    const { orders, now, setTime } = await setup()
    const first = await checkInOrder('tx-7k3p9qab ', 'gig', { orders, now })
    expect(first).toEqual({
      status: 'checked-in',
      code: 'tx-7k3p9qab',
      order: { id: 'TX-7K3P9QAB', buyerName: 'Ada Lovelace', lines: order.lines, checkedInAt: '2027-01-01T19:30:00.000Z' },
    })

    setTime('2027-01-01T20:10:00.000Z')
    const second = await checkInOrder('TX-7K3P9QAB', 'gig', { orders, now })
    expect(second.status).toBe('already-checked-in')
    expect(second.status === 'already-checked-in' && second.order.checkedInAt).toBe('2027-01-01T19:30:00.000Z')
  })

  it('says when the code is not an order number, unknown, or for another event', async () => {
    const { orders, now } = await setup()
    expect(await checkInOrder('   ', 'gig', { orders, now })).toEqual({ status: 'invalid', code: '' })
    expect(await checkInOrder('hello', 'gig', { orders, now })).toEqual({ status: 'invalid', code: 'hello' })
    expect(await checkInOrder('TX-AAAAAAAA', 'gig', { orders, now })).toEqual({ status: 'not-found', code: 'TX-AAAAAAAA' })
    expect(await checkInOrder('TX-7K3P9QAB', 'other', { orders, now })).toEqual({ status: 'other-event', code: 'TX-7K3P9QAB' })
    // None of these used the ticket.
    expect((await checkInOrder('TX-7K3P9QAB', 'gig', { orders, now })).status).toBe('checked-in')
  })
})
