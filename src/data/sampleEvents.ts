import { freeSeatCounts } from '../lib/seats.ts'
import type { Event, SeatMap, SeatRow, TicketType } from './types.ts'

/** Rows of `count` seats numbered 1..count, all of one ticket type, e.g. rows('stalls', ['A', 'B'], 10, 'vip'). */
function rows(sectionId: string, labels: string[], count: number, ticketTypeId: string): SeatRow[] {
  return labels.map((label) => ({
    label,
    seats: Array.from({ length: count }, (_, i) => ({
      id: `${sectionId}-${label}-${i + 1}`,
      number: String(i + 1),
      ticketTypeId,
    })),
  }))
}

const lindenhofSeatMap: SeatMap = {
  sections: [
    {
      id: 'stalls',
      name: 'Stalls',
      rows: [...rows('stalls', ['A', 'B'], 10, 'vip'), ...rows('stalls', ['C', 'D', 'E', 'F'], 12, 'standard')],
    },
    { id: 'balcony', name: 'Balcony', rows: rows('balcony', ['A', 'B', 'C'], 14, 'balcony') },
  ],
}

/** A few seats already sold, so the map shows taken seats from the start. */
const chamberConcertTaken = ['stalls-A-5', 'stalls-A-6', 'stalls-C-1', 'stalls-C-2', 'stalls-D-7', 'balcony-B-8']

/** Sets each type's `available` to its free seats and `capacity` to all its seats, so they always match the map. */
function withSeatCounts(
  ticketTypes: Omit<TicketType, 'available' | 'capacity'>[],
  seatMap: SeatMap,
  taken: string[],
): TicketType[] {
  const free = freeSeatCounts(ticketTypes, seatMap, taken)
  const all = freeSeatCounts(ticketTypes, seatMap)
  return ticketTypes.map((t) => ({ ...t, available: free[t.id]!, capacity: all[t.id]! }))
}

export const sampleEvents: Event[] = [
  {
    id: 'midnight-jazz-session',
    name: 'Midnight Jazz Session',
    description:
      'An intimate late-night set with a rotating quartet of local jazz musicians. Doors open one hour before the show.',
    startsAt: '2027-02-12T22:00:00+01:00',
    timeZone: 'Europe/Berlin',
    venue: { name: 'Blue Cellar', city: 'Berlin', address: 'Oranienstraße 12, 10999 Berlin' },
    currency: 'EUR',
    ticketTypes: [
      { id: 'standard', name: 'Standard', priceCents: 2500, available: 80 },
      { id: 'table', name: 'Reserved table seat', priceCents: 4000, available: 0 },
    ],
  },
  {
    id: 'frontend-summit-2027',
    name: 'Frontend Summit 2027',
    description:
      'A full day of talks and workshops on building fast, accessible web apps. Lunch and coffee included.',
    startsAt: '2027-03-18T09:00:00+00:00',
    timeZone: 'Europe/London',
    venue: { name: 'Riverside Hall', city: 'London', address: '1 Thames Walk, London SE1' },
    currency: 'GBP',
    ticketTypes: [
      { id: 'early-bird', name: 'Early bird', priceCents: 14900, available: 0 },
      { id: 'regular', name: 'Regular', priceCents: 19900, available: 250 },
      { id: 'student', name: 'Student', priceCents: 7900, available: 40 },
      { id: 'vip', name: 'VIP', priceCents: 34900, available: 20 },
    ],
  },
  {
    id: 'open-air-cinema-classics',
    name: 'Open-Air Cinema: Classics Night',
    description:
      'Bring a blanket for a double feature of restored film classics under the stars. Food trucks on site.',
    startsAt: '2027-06-05T20:30:00+02:00',
    timeZone: 'Europe/Amsterdam',
    venue: { name: 'Westerpark Lawn', city: 'Amsterdam', address: 'Haarlemmerweg 8, Amsterdam' },
    currency: 'EUR',
    ticketTypes: [
      { id: 'lawn', name: 'Lawn', priceCents: 1200, available: 400 },
      { id: 'deckchair', name: 'Deckchair', priceCents: 1800, available: 60 },
    ],
  },
  {
    id: 'city-half-marathon',
    name: 'City Half Marathon',
    description: 'A flat, fast 21.1 km course through the old town. Includes timing chip, medal and finish-line snacks.',
    startsAt: '2027-04-25T08:00:00-04:00',
    timeZone: 'America/New_York',
    venue: { name: 'Battery Park', city: 'New York', address: 'Battery Park, New York, NY 10004' },
    currency: 'USD',
    ticketTypes: [{ id: 'runner', name: 'Runner entry', priceCents: 8500, available: 1500 }],
  },
  {
    id: 'winter-chamber-concert',
    name: 'Winter Chamber Concert',
    description:
      'Schubert and Brahms by candlelight, played by a string quartet with piano. Every seat is numbered: pick yours on the seat map.',
    startsAt: '2027-01-23T19:30:00+01:00',
    timeZone: 'Europe/Vienna',
    venue: {
      name: 'Lindenhof Theatre',
      city: 'Vienna',
      address: 'Lindengasse 21, 1070 Vienna',
      seatMap: lindenhofSeatMap,
    },
    currency: 'EUR',
    ticketTypes: withSeatCounts(
      [
        { id: 'vip', name: 'VIP', priceCents: 8000 },
        { id: 'standard', name: 'Standard', priceCents: 4500 },
        { id: 'balcony', name: 'Balcony', priceCents: 3000 },
      ],
      lindenhofSeatMap,
      chamberConcertTaken,
    ),
    takenSeatIds: chamberConcertTaken,
  },
]
