import type { Event } from './types.ts'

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
]
