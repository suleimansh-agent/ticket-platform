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
  /** Tickets of this type still for sale; 0 means sold out. */
  available: number
  /**
   * How many tickets of this type were put on sale in total, so `capacity - available` have been sold
   * (or are being bought). Set for organizers' events; the sample events don't have it.
   */
  capacity?: number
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
  /** The organizer who owns the event and may edit it. Absent for seeded sample events. */
  organizerId?: string
}

/** An organizer account as the app sees it (never includes the password hash). */
export interface Organizer {
  id: string
  name: string
  email: string
}

/** The fields the home page needs; keeps list payloads small. */
export type EventSummary = Pick<Event, 'id' | 'name' | 'startsAt' | 'timeZone' | 'venue' | 'currency'> & {
  /** Lowest price in minor units among ticket types still on sale, or null when none is. */
  priceFromCents: number | null
  /** True when the event has ticket types but every one of them is sold out. */
  soldOut: boolean
}

export interface Buyer {
  name: string
  email: string
}

export interface OrderLine {
  ticketTypeId: string
  /** Ticket type name and price at the time of purchase. */
  name: string
  unitPriceCents: number
  quantity: number
}

export interface Order {
  /** The order number shown to the buyer, e.g. "TX-7K3P9QAB". */
  id: string
  /** What the event looked like when the order was placed. */
  event: Pick<Event, 'id' | 'name' | 'startsAt' | 'timeZone' | 'venue' | 'currency'>
  buyer: Buyer
  lines: OrderLine[]
  totalCents: number
  /** ISO 8601 date-time (UTC). */
  createdAt: string
}
