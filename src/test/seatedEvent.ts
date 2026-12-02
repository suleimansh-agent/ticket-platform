import type { Event } from '../data/types'

/**
 * A small seated event for tests: Stalls row A (seats 1-3, VIP), Stalls row B (seats 1-3, Regular), Balcony row A
 * (seats 1-2, Regular). Stalls A-2 is already taken.
 */
export function seatedEvent(): Event {
  const seat = (section: string, row: string, number: number, ticketTypeId: string) => ({
    id: `${section}-${row}-${number}`,
    number: String(number),
    ticketTypeId,
  })
  return {
    id: 'recital',
    name: 'Recital',
    description: 'A recital.',
    startsAt: '2027-01-01T19:00:00+01:00',
    timeZone: 'Europe/Vienna',
    venue: {
      name: 'Small Hall',
      city: 'Vienna',
      address: 'Street 2',
      seatMap: {
        sections: [
          {
            id: 'stalls',
            name: 'Stalls',
            rows: [
              { label: 'A', seats: [1, 2, 3].map((n) => seat('stalls', 'A', n, 'vip')) },
              { label: 'B', seats: [1, 2, 3].map((n) => seat('stalls', 'B', n, 'regular')) },
            ],
          },
          {
            id: 'balcony',
            name: 'Balcony',
            rows: [{ label: 'A', seats: [1, 2].map((n) => seat('balcony', 'A', n, 'regular')) }],
          },
        ],
      },
    },
    currency: 'EUR',
    ticketTypes: [
      { id: 'vip', name: 'VIP', priceCents: 8000, available: 2 },
      { id: 'regular', name: 'Regular', priceCents: 3000, available: 5 },
    ],
    takenSeatIds: ['stalls-A-2'],
  }
}
