// An event's attendee list for its organizer: one row per ticket (not per order), as a CSV download.
// Pure functions, used by the attendees CSV route (server).
import type { EventRepository } from '../data/EventRepository.ts'
import type { OrderRepository } from '../data/OrderRepository.ts'
import type { Event, Order } from '../data/types.ts'
import { isoToZonedLocal } from '../lib/time.ts'
import { csvFile, ownEvent, searchOrders } from './sales.ts'

/** One ticket of an order. */
export interface Attendee {
  orderId: string
  buyerName: string
  buyerEmail: string
  ticketType: string
  /** e.g. "Stalls, row A, seat 5"; null for a ticket without a seat. */
  seat: string | null
  /** When the order was placed: ISO 8601, UTC. */
  orderedAt: string
  /** Orders are checked in as a whole, so every ticket of an order shares this. */
  checkedIn: boolean
}

/** Every ticket of `orders`, in the orders' order, then their lines' and seats' order. */
export function attendees(orders: readonly Order[]): Attendee[] {
  return orders.flatMap((order) =>
    order.lines.flatMap((line) =>
      Array.from({ length: line.quantity }, (_, i) => ({
        orderId: order.id,
        buyerName: order.buyer.name,
        buyerEmail: order.buyer.email,
        ticketType: line.name,
        seat: line.seats?.[i]?.label ?? null,
        orderedAt: order.createdAt,
        checkedIn: Boolean(order.checkedInAt),
      })),
    ),
  )
}

/**
 * The attendee list as CSV, one row per ticket, like the sales CSV (byte order mark, formulas defused). The order
 * date is the venue's wall-clock time. A Seat column is added for an event with a seat map.
 */
export function attendeesCsv(rows: readonly Attendee[], { timeZone, seated }: { timeZone: string; seated: boolean }): string {
  const header = ['Buyer name', 'Email', 'Ticket type', ...(seated ? ['Seat'] : []), `Order date (${timeZone})`, 'Checked in', 'Order number']
  return csvFile([
    header,
    ...rows.map((a) => [
      a.buyerName,
      a.buyerEmail,
      a.ticketType,
      ...(seated ? [a.seat ?? ''] : []),
      isoToZonedLocal(a.orderedAt, timeZone).replace('T', ' '),
      a.checkedIn ? 'Yes' : 'No',
      a.orderId,
    ]),
  ])
}

/** The CSV's file name, e.g. "jazz-night-attendees.csv". */
export function attendeesCsvFileName(eventId: string): string {
  return `${eventId.replace(/[^a-zA-Z0-9-]/g, '') || 'event'}-attendees.csv`
}

/**
 * An event and the tickets of its orders matching `query` (all for ""), for its organizer only: null when the event
 * doesn't exist or belongs to someone else, so callers answer both the same way (404).
 */
export async function loadEventAttendees(
  { events, orders }: { events: EventRepository; orders: OrderRepository },
  eventId: string,
  organizerId: string,
  query = '',
): Promise<{ event: Event; attendees: Attendee[] } | null> {
  const event = await ownEvent(events, eventId, organizerId)
  if (!event) return null
  const matching = searchOrders(
    (await orders.listOrdersByEvent(event.id)).map((o) => ({ order: o, buyerName: o.buyer.name, buyerEmail: o.buyer.email })),
    query,
  )
  return { event, attendees: attendees(matching.map((m) => m.order)) }
}
