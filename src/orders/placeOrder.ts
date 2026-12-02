// Server only: turns a checkout request into a stored order and takes the tickets.
import type { EventRepository, TicketQuantity } from '../data/EventRepository'
import type { OrderRepository } from '../data/OrderRepository'
import type { Order } from '../data/types'
import { MAX_TICKETS_PER_TYPE, type PlaceOrderResult, validateBuyer } from '../lib/checkout'
import { generateOrderId } from './orderId'

export interface PlaceOrderDeps {
  events: EventRepository
  orders: OrderRepository
  newOrderId?: () => string
  now?: () => Date
}

/**
 * Places an order. `input` comes straight from the browser, so every field is checked here;
 * prices always come from the stored event, never from the request.
 */
export async function placeOrder(input: unknown, deps: PlaceOrderDeps): Promise<PlaceOrderResult> {
  const { events, orders, newOrderId = generateOrderId, now = () => new Date() } = deps

  const parsed = parseRequest(input)
  if (!parsed.ok) return parsed
  const { eventId, name, email, tickets } = parsed

  const reservation = await events.reserveTickets(eventId, tickets)
  if (!reservation.ok) {
    switch (reservation.reason) {
      case 'event-not-found':
        return { ok: false, error: 'This event does not exist.' }
      case 'unknown-ticket-type':
        return {
          ok: false,
          error: 'One of the ticket types is no longer offered. Please check your selection.',
          ticketTypes: reservation.event.ticketTypes,
        }
      case 'not-enough-tickets':
        return {
          ok: false,
          error: 'Sorry, there are not enough tickets left for your selection. The counts have been updated.',
          ticketTypes: reservation.event.ticketTypes,
        }
    }
  }

  const { event } = reservation
  const lines = tickets.map(({ ticketTypeId, quantity }) => {
    const ticketType = event.ticketTypes.find((t) => t.id === ticketTypeId)!
    return { ticketTypeId, name: ticketType.name, unitPriceCents: ticketType.priceCents, quantity }
  })
  const order: Order = {
    id: newOrderId(),
    event: {
      id: event.id,
      name: event.name,
      startsAt: event.startsAt,
      timeZone: event.timeZone,
      venue: event.venue,
      currency: event.currency,
    },
    buyer: { name, email },
    lines,
    totalCents: lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0),
    createdAt: now().toISOString(),
  }

  try {
    await orders.createOrder(order)
  } catch (err) {
    await events.releaseTickets(eventId, tickets)
    throw err
  }
  return { ok: true, orderId: order.id }
}

type ParsedRequest =
  | { ok: true; eventId: string; name: string; email: string; tickets: TicketQuantity[] }
  | { ok: false; error: string }

function parseRequest(input: unknown): ParsedRequest {
  const invalid = { ok: false, error: 'The order request is invalid.' } as const
  if (!isRecord(input)) return invalid
  const { eventId, name, email, tickets } = input
  if (typeof eventId !== 'string' || typeof name !== 'string' || typeof email !== 'string') return invalid
  if (!isRecord(tickets)) return invalid

  const buyerErrors = validateBuyer({ name, email })
  const buyerError = buyerErrors.name ?? buyerErrors.email
  if (buyerError) return { ok: false, error: buyerError }

  const quantities: TicketQuantity[] = []
  for (const [ticketTypeId, quantity] of Object.entries(tickets)) {
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 0) return invalid
    if (quantity > MAX_TICKETS_PER_TYPE) {
      return { ok: false, error: `You can buy at most ${MAX_TICKETS_PER_TYPE} tickets of each type.` }
    }
    if (quantity > 0) quantities.push({ ticketTypeId, quantity })
  }
  if (quantities.length === 0) return { ok: false, error: 'Choose at least one ticket.' }

  return { ok: true, eventId, name: name.trim(), email: email.trim(), tickets: quantities }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
