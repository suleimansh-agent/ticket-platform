import type { Event, EventSummary } from './types'

export function lowestPriceCents(event: Pick<Event, 'ticketTypes'>): number | null {
  if (event.ticketTypes.length === 0) return null
  return Math.min(...event.ticketTypes.map((t) => t.priceCents))
}

export function toEventSummary(event: Event): EventSummary {
  const { id, name, startsAt, timeZone, venue, currency } = event
  return { id, name, startsAt, timeZone, venue, currency, priceFromCents: lowestPriceCents(event) }
}
