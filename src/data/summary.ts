import type { Event, EventSummary, Venue, VenueInfo } from './types.ts'

/** Cheapest price among ticket types that still have tickets, or null when none has. */
export function lowestPriceCents(event: Pick<Event, 'ticketTypes'>): number | null {
  const onSale = event.ticketTypes.filter((t) => t.available > 0)
  if (onSale.length === 0) return null
  return Math.min(...onSale.map((t) => t.priceCents))
}

/** True when the event has ticket types but none has tickets left. */
export function isSoldOut(event: Pick<Event, 'ticketTypes'>): boolean {
  return event.ticketTypes.length > 0 && event.ticketTypes.every((t) => t.available <= 0)
}

export function toEventSummary(event: Event): EventSummary {
  const { id, name, startsAt, timeZone, venue, currency } = event
  return {
    id,
    name,
    startsAt,
    timeZone,
    venue: venueInfo(venue),
    currency,
    priceFromCents: lowestPriceCents(event),
    soldOut: isSoldOut(event),
  }
}

/** The venue without its seat map, which only the event page needs. */
export function venueInfo({ name, city, address }: Venue): VenueInfo {
  return { name, city, address }
}
