export interface Venue {
  name: string
  city: string
  address: string
  /** Numbered seats. Only venues with a seat map sell seats; without one, buyers pick quantities. */
  seatMap?: SeatMap
}

/** A venue's name and place, without its seat map: what lists and orders keep. */
export type VenueInfo = Pick<Venue, 'name' | 'city' | 'address'>

export interface SeatMap {
  /** In the order they are shown, from the stage outwards. */
  sections: SeatSection[]
}

export interface SeatSection {
  id: string
  /** e.g. "Stalls" */
  name: string
  rows: SeatRow[]
}

export interface SeatRow {
  /** e.g. "A" */
  label: string
  /** Left to right as seen from the seats, facing the stage. */
  seats: Seat[]
}

export interface Seat {
  /** Unique within the seat map, e.g. "stalls-A-5". */
  id: string
  /** The number printed on the seat, e.g. "5". */
  number: string
  /** The seat's price and category come from this ticket type of the event. */
  ticketTypeId: string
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
  /**
   * Seats of `venue.seatMap` already sold for this event. For a seated event, each ticket type's `available` is
   * the number of its seats not in this list, and its `capacity` the number of its seats.
   */
  takenSeatIds?: string[]
}

/** An organizer account as the app sees it (never includes the password hash). */
export interface Organizer {
  id: string
  name: string
  email: string
}

/** The fields the home page needs; keeps list payloads small. */
export type EventSummary = Pick<Event, 'id' | 'name' | 'startsAt' | 'timeZone' | 'currency'> & {
  venue: VenueInfo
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
  /** For a seated event: the seats bought on this line, `quantity` of them. */
  seats?: OrderSeat[]
}

export interface OrderSeat {
  id: string
  /** e.g. "Stalls, row A, seat 5" */
  label: string
}

export interface Order {
  /** The order number shown to the buyer, e.g. "TX-7K3P9QAB". */
  id: string
  /** What the event looked like when the order was placed. */
  event: Pick<Event, 'id' | 'name' | 'startsAt' | 'timeZone' | 'currency'> & { venue: VenueInfo }
  buyer: Buyer
  lines: OrderLine[]
  /** The discount code used, if any, and what it took off. */
  discount?: OrderDiscount
  /** What the buyer paid: the lines' sum minus `discount`. */
  totalCents: number
  /** ISO 8601 date-time (UTC). */
  createdAt: string
  /** When the order's tickets were let in at the door (ISO 8601, UTC). Absent until then. */
  checkedInAt?: string
}

/** A discount code used on an order, as it was when the order was placed. */
export interface OrderDiscount {
  /** e.g. "EARLY20" */
  code: string
  percentOff: number
  /** Taken off the lines' sum, in minor units. */
  amountCents: number
}

/** A code an organizer made for one event, e.g. EARLY20: 20% off, for 50 orders, until a day they picked. */
export interface DiscountCode {
  eventId: string
  /** Upper case, e.g. "EARLY20"; buyers may type it in any case. */
  code: string
  /** Whole percent taken off the order's total, 1 to 100. */
  percentOff: number
  /** How many orders may use it. */
  maxUses: number
  /** How many orders used it so far. */
  uses: number
  /** The last day it works, "YYYY-MM-DD", in the event's time zone as the organizer picked it. */
  lastDay: string
  /** When it stops working (ISO 8601, UTC): the end of `lastDay` at the venue. */
  expiresAt: string
  /** ISO 8601, UTC. */
  createdAt: string
}
