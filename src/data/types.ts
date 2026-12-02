export interface Venue {
  name: string
  city: string
  address: string
}

export interface TicketType {
  id: string
  name: string
  /** Price in minor units (e.g. cents) to avoid floating-point money. */
  priceCents: number
}

export interface Event {
  id: string
  name: string
  description: string
  /** ISO 8601 date-time with offset, e.g. "2027-03-14T20:00:00+01:00". */
  startsAt: string
  /** IANA time zone of the venue, used to show the local start time. */
  timeZone: string
  venue: Venue
  /** ISO 4217 currency code, e.g. "EUR". */
  currency: string
  ticketTypes: TicketType[]
}

/** The fields the home page needs; keeps list payloads small. */
export type EventSummary = Pick<Event, 'id' | 'name' | 'startsAt' | 'timeZone' | 'venue' | 'currency'> & {
  /** Lowest ticket price in minor units, or null when no tickets are defined. */
  priceFromCents: number | null
}
