// An event's sales for its organizer: totals per ticket type, the orders, searching them and the CSV download.
// Pure functions, used by the Sales page (server and browser) and the CSV route (server).
import type { EventRepository } from '../data/EventRepository.ts'
import type { OrderRepository } from '../data/OrderRepository.ts'
import type { Event, Order } from '../data/types.ts'
import { isoToZonedLocal } from '../lib/time.ts'

export interface TicketTypeSales {
  ticketTypeId: string
  name: string
  /** The current price; for a type no longer on the event, the price it was last sold at. */
  priceCents: number
  sold: number
  /** At the ticket prices, before discount codes (those are in the totals' `discountCents`). */
  revenueCents: number
  /** Still for sale; null for a type that is no longer on the event. */
  left: number | null
}

/** One row of the orders table (and of the CSV). */
export interface SalesOrder {
  id: string
  buyerName: string
  buyerEmail: string
  lines: { ticketTypeId: string; name: string; quantity: number }[]
  /** Tickets in the order. */
  quantity: number
  /** What the buyer paid, after any discount. */
  totalCents: number
  /** The discount code used, or null. */
  discountCode: string | null
  /** ISO 8601, UTC. */
  createdAt: string
  /** ISO 8601, UTC; null until checked in. */
  checkedInAt: string | null
}

export interface SalesReport {
  ticketTypes: TicketTypeSales[]
  totals: {
    sold: number
    /** What buyers paid: the ticket types' revenue minus `discountCents`. */
    revenueCents: number
    /** Taken off by discount codes. */
    discountCents: number
    left: number
    orders: number
    checkedInOrders: number
    checkedInTickets: number
  }
  /** Newest first. */
  orders: SalesOrder[]
}

/** Sums up `orders` (all of `event`'s orders) per ticket type, in the event's ticket type order. */
export function salesReport(event: Pick<Event, 'ticketTypes'>, orders: readonly Order[]): SalesReport {
  const byType = new Map<string, TicketTypeSales>(
    event.ticketTypes.map((t) => [
      t.id,
      { ticketTypeId: t.id, name: t.name, priceCents: t.priceCents, sold: 0, revenueCents: 0, left: t.available },
    ]),
  )
  const rows: SalesOrder[] = []
  for (const order of orders) {
    for (const line of order.lines) {
      let sales = byType.get(line.ticketTypeId)
      if (!sales) {
        // A type that was sold and later taken off the event: keep its sales in the totals.
        sales = { ticketTypeId: line.ticketTypeId, name: line.name, priceCents: line.unitPriceCents, sold: 0, revenueCents: 0, left: null }
        byType.set(line.ticketTypeId, sales)
      }
      sales.sold += line.quantity
      sales.revenueCents += line.quantity * line.unitPriceCents
    }
    rows.push({
      id: order.id,
      buyerName: order.buyer.name,
      buyerEmail: order.buyer.email,
      lines: order.lines.map(({ ticketTypeId, name, quantity }) => ({ ticketTypeId, name, quantity })),
      quantity: order.lines.reduce((sum, line) => sum + line.quantity, 0),
      totalCents: order.totalCents,
      discountCode: order.discount?.code ?? null,
      createdAt: order.createdAt,
      checkedInAt: order.checkedInAt ?? null,
    })
  }
  const ticketTypes = [...byType.values()]
  const checkedIn = rows.filter((row) => row.checkedInAt !== null)
  return {
    ticketTypes,
    totals: {
      sold: ticketTypes.reduce((sum, t) => sum + t.sold, 0),
      revenueCents: rows.reduce((sum, row) => sum + row.totalCents, 0),
      discountCents: orders.reduce((sum, order) => sum + (order.discount?.amountCents ?? 0), 0),
      left: ticketTypes.reduce((sum, t) => sum + (t.left ?? 0), 0),
      orders: rows.length,
      checkedInOrders: checkedIn.length,
      checkedInTickets: checkedIn.reduce((sum, row) => sum + row.quantity, 0),
    },
    orders: rows,
  }
}

/** The orders whose buyer name or email contains `query`, ignoring case and surrounding spaces; all for "". */
export function searchOrders<T extends Pick<SalesOrder, 'buyerName' | 'buyerEmail'>>(orders: readonly T[], query: string): T[] {
  const wanted = query.trim().toLowerCase()
  if (!wanted) return [...orders]
  return orders.filter((o) => o.buyerName.toLowerCase().includes(wanted) || o.buyerEmail.toLowerCase().includes(wanted))
}

/** "2 × Regular, 1 × VIP" */
export function describeLines(lines: SalesOrder['lines']): string {
  return lines.map((line) => `${line.quantity} × ${line.name}`).join(', ')
}

/**
 * The orders table as CSV (RFC 4180: comma-separated, CRLF line ends, quoted when needed), with a byte order mark
 * so spreadsheet apps read it as UTF-8. Times are the venue's wall-clock time, amounts in major units.
 */
export function salesCsv(orders: readonly SalesOrder[], { currency, timeZone }: Pick<Event, 'currency' | 'timeZone'>): string {
  const localTime = (iso: string) => isoToZonedLocal(iso, timeZone).replace('T', ' ')
  const header = [
    'Order number',
    'Buyer name',
    'Email',
    'Ticket types',
    'Quantity',
    `Total (${currency})`,
    'Discount code',
    `Bought at (${timeZone})`,
    'Checked in',
    `Checked in at (${timeZone})`,
  ]
  const rows = orders.map((o) => [
    o.id,
    o.buyerName,
    o.buyerEmail,
    describeLines(o.lines),
    String(o.quantity),
    (o.totalCents / 100).toFixed(2),
    o.discountCode ?? '',
    localTime(o.createdAt),
    o.checkedInAt ? 'Yes' : 'No',
    o.checkedInAt ? localTime(o.checkedInAt) : '',
  ])
  return csvFile([header, ...rows])
}

/**
 * Rows of cells as a CSV file (RFC 4180: comma-separated, CRLF line ends, quoted when needed), with a byte order mark
 * so spreadsheet apps read it as UTF-8.
 */
export function csvFile(rows: readonly (readonly string[])[]): string {
  return '﻿' + rows.map((cells) => cells.map(csvCell).join(',')).join('\r\n') + '\r\n'
}

function csvCell(value: string): string {
  // Buyers type their own names: a leading =, +, -, @, tab or CR would make spreadsheet apps run it as a formula.
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe
}

/** The CSV's file name, e.g. "jazz-night-a1b2c3-orders.csv". */
export function salesCsvFileName(eventId: string): string {
  return `${eventId.replace(/[^a-zA-Z0-9-]/g, '') || 'event'}-orders.csv`
}

/**
 * An event and its sales, for its organizer only: null when the event doesn't exist or belongs to someone else,
 * so callers answer both the same way (404).
 */
export async function loadEventSales(
  { events, orders }: { events: EventRepository; orders: OrderRepository },
  eventId: string,
  organizerId: string,
): Promise<{ event: Event; report: SalesReport } | null> {
  const event = await ownEvent(events, eventId, organizerId)
  if (!event) return null
  return { event, report: salesReport(event, await orders.listOrdersByEvent(event.id)) }
}

/** The event when `organizerId` organizes it; null when it doesn't exist or belongs to someone else. */
export async function ownEvent(events: EventRepository, eventId: string, organizerId: string): Promise<Event | null> {
  const event = await events.getEvent(eventId)
  return event && event.organizerId === organizerId ? event : null
}
