import type { Order } from '../data/types'

/** A two-ticket order for Frontend Summit 2027 (no seats). */
export function plainOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'TX-AAAA2222',
    event: {
      id: 'frontend-summit-2027',
      name: 'Frontend Summit 2027',
      startsAt: '2027-03-18T09:00:00+00:00',
      timeZone: 'Europe/London',
      venue: { name: 'Riverside Hall', city: 'London', address: '1 Thames Walk' },
      currency: 'GBP',
    },
    buyer: { name: 'Ada Lovelace', email: 'ada@example.com' },
    lines: [
      { ticketTypeId: 'regular', name: 'Regular', unitPriceCents: 19900, quantity: 2 },
      { ticketTypeId: 'vip', name: 'VIP', unitPriceCents: 34900, quantity: 1 },
    ],
    totalCents: 74700,
    createdAt: '2026-12-02T12:00:00.000Z',
    ...overrides,
  }
}

/** Two seats for the Winter Chamber Concert. */
export function seatedOrder(overrides: Partial<Order> = {}): Order {
  return {
    id: 'TX-SEAT2222',
    event: {
      id: 'winter-chamber-concert',
      name: 'Winter Chamber Concert',
      startsAt: '2027-01-23T19:30:00+01:00',
      timeZone: 'Europe/Vienna',
      venue: { name: 'Lindenhof Theatre', city: 'Vienna', address: 'Lindengasse 21' },
      currency: 'EUR',
    },
    buyer: { name: 'Ada Lovelace', email: 'ada@example.com' },
    lines: [
      {
        ticketTypeId: 'vip',
        name: 'VIP',
        unitPriceCents: 8000,
        quantity: 2,
        seats: [
          { id: 'stalls-A-1', label: 'Stalls, row A, seat 1' },
          { id: 'stalls-A-2', label: 'Stalls, row A, seat 2' },
        ],
      },
    ],
    totalCents: 16000,
    createdAt: '2026-12-03T12:00:00.000Z',
    ...overrides,
  }
}
