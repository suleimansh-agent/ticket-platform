// Server only: turns a checkout request into a stored order and takes the tickets or seats.
import type { DiscountRepository } from '../data/DiscountRepository'
import type { EventRepository, TicketQuantity } from '../data/EventRepository'
import type { OrderRepository } from '../data/OrderRepository'
import { venueInfo } from '../data/summary'
import type { DiscountCode, Event, Order, OrderLine } from '../data/types'
import { MAX_TICKETS_PER_TYPE, type PlaceOrderResult, validateBuyer } from '../lib/checkout'
import { discountAmountCents, discountProblem, normalizeDiscountCode } from '../lib/discounts'
import { MAX_TYPED_CODE_LENGTH } from './checkDiscount'
import { indexSeats, MAX_SEATS_PER_ORDER, seatLabel, seatOrderLines } from '../lib/seats'
import { generateOrderId } from './orderId'

export interface PlaceOrderDeps {
  events: EventRepository
  orders: OrderRepository
  /** Needed for orders with a discount code; without it, every code is refused. */
  discounts?: DiscountRepository
  newOrderId?: () => string
  now?: () => Date
}

/**
 * Places an order. `input` comes straight from the browser, so every field is checked here;
 * prices always come from the stored event, never from the request.
 */
export async function placeOrder(input: unknown, deps: PlaceOrderDeps): Promise<PlaceOrderResult> {
  const { events, orders, discounts, newOrderId = generateOrderId, now = () => new Date() } = deps

  const parsed = parseRequest(input)
  if (!parsed.ok) return parsed
  const { eventId, name, email, discountCode } = parsed

  // The code's use is taken first (atomically, so it is never used more often than allowed) and given back if the
  // order isn't placed after all.
  let discount: DiscountCode | undefined
  if (discountCode) {
    const redeemed = discounts ? await discounts.redeem(eventId, discountCode, now()) : ({ ok: false, reason: 'not-found' } as const)
    if (!redeemed.ok) return { ok: false, error: discountProblem(redeemed.reason), discountRejected: true }
    discount = redeemed.discount
  }
  const giveBackCode = async () => {
    if (discount) await discounts!.release(eventId, discount.code)
  }

  let reserved: Reserved
  try {
    reserved = parsed.seats ? await takeSeats(events, eventId, parsed.seats) : await takeTickets(events, eventId, parsed.tickets)
  } catch (err) {
    await giveBackCode()
    throw err
  }
  if (!reserved.ok) {
    await giveBackCode()
    return reserved
  }
  const { event, lines, giveBack } = reserved
  const subtotalCents = lines.reduce((sum, line) => sum + line.unitPriceCents * line.quantity, 0)
  const discountCents = discount ? discountAmountCents(subtotalCents, discount.percentOff) : 0

  const order: Order = {
    id: newOrderId(),
    event: {
      id: event.id,
      name: event.name,
      startsAt: event.startsAt,
      timeZone: event.timeZone,
      venue: venueInfo(event.venue),
      currency: event.currency,
    },
    buyer: { name, email },
    lines,
    ...(discount && { discount: { code: discount.code, percentOff: discount.percentOff, amountCents: discountCents } }),
    totalCents: subtotalCents - discountCents,
    createdAt: now().toISOString(),
  }

  try {
    await orders.createOrder(order)
  } catch (err) {
    await giveBack()
    await giveBackCode()
    throw err
  }
  return { ok: true, orderId: order.id }
}

type Reserved =
  | { ok: true; event: Event; lines: OrderLine[]; giveBack: () => Promise<void> }
  | Extract<PlaceOrderResult, { ok: false }>

async function takeTickets(events: EventRepository, eventId: string, tickets: TicketQuantity[]): Promise<Reserved> {
  const reservation = await events.reserveTickets(eventId, tickets)
  if (!reservation.ok) {
    switch (reservation.reason) {
      case 'event-not-found':
        return { ok: false, error: EVENT_NOT_FOUND }
      case 'seated-event':
        return { ok: false, error: 'This event has numbered seats: pick yours on the seat map.' }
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
  return { ok: true, event, lines, giveBack: () => events.releaseTickets(eventId, tickets) }
}

async function takeSeats(events: EventRepository, eventId: string, seatIds: string[]): Promise<Reserved> {
  const reservation = await events.reserveSeats(eventId, seatIds)
  if (!reservation.ok) {
    if (reservation.reason === 'event-not-found') return { ok: false, error: EVENT_NOT_FOUND }
    const { event } = reservation
    const current = { ticketTypes: event.ticketTypes, takenSeatIds: event.takenSeatIds ?? [] }
    switch (reservation.reason) {
      case 'not-seated':
        return { ok: false, error: 'This event has no seat map: choose how many tickets you want instead.' }
      case 'unknown-seat':
        return { ok: false, error: 'One of the seats does not exist. Please check your selection.', ...current }
      case 'seats-taken': {
        const seats = indexSeats(event.venue.seatMap)
        const labels = reservation.seatIds.map((id) => seatLabel(seats.get(id)!))
        const one = labels.length === 1
        return {
          ok: false,
          error:
            `Sorry, someone else just bought ${one ? 'this seat' : 'these seats'}: ${labels.join('; ')}. ` +
            `Please pick ${one ? 'another one' : 'others'}.`,
          ...current,
        }
      }
    }
  }

  const { event } = reservation
  const lines = seatOrderLines(event, seatIds)
  return { ok: true, event, lines, giveBack: () => events.releaseSeats(eventId, seatIds) }
}

const EVENT_NOT_FOUND = 'This event does not exist.'

type ParsedRequest =
  | ({ ok: true; eventId: string; name: string; email: string; discountCode?: string } & (
      | { tickets: TicketQuantity[]; seats?: undefined }
      | { seats: string[]; tickets?: undefined }
    ))
  | { ok: false; error: string }

function parseRequest(input: unknown): ParsedRequest {
  const invalid = { ok: false, error: 'The order request is invalid.' } as const
  if (!isRecord(input)) return invalid
  const { eventId, name, email, tickets, seats, discountCode } = input
  if (typeof eventId !== 'string' || typeof name !== 'string' || typeof email !== 'string') return invalid
  if (discountCode !== undefined && (typeof discountCode !== 'string' || discountCode.length > MAX_TYPED_CODE_LENGTH)) {
    return invalid
  }
  // Exactly one of the two: quantities for events without a seat map, seats for seated events.
  if ((tickets === undefined) === (seats === undefined)) return invalid
  if (tickets !== undefined && !isRecord(tickets)) return invalid
  if (seats !== undefined && !isSeatList(seats)) return invalid

  const buyerErrors = validateBuyer({ name, email })
  const buyerError = buyerErrors.name ?? buyerErrors.email
  if (buyerError) return { ok: false, error: buyerError }
  const code = discountCode === undefined ? '' : normalizeDiscountCode(discountCode)
  const buyer = { eventId, name: name.trim(), email: email.trim(), ...(code && { discountCode: code }) }

  if (isSeatList(seats)) {
    if (new Set(seats).size !== seats.length) return invalid
    if (seats.length === 0) return { ok: false, error: 'Choose at least one seat.' }
    if (seats.length > MAX_SEATS_PER_ORDER) {
      return { ok: false, error: `You can buy at most ${MAX_SEATS_PER_ORDER} seats in one order.` }
    }
    return { ok: true, ...buyer, seats }
  }
  if (!isRecord(tickets)) return invalid

  const quantities: TicketQuantity[] = []
  for (const [ticketTypeId, quantity] of Object.entries(tickets)) {
    if (typeof quantity !== 'number' || !Number.isInteger(quantity) || quantity < 0) return invalid
    if (quantity > MAX_TICKETS_PER_TYPE) {
      return { ok: false, error: `You can buy at most ${MAX_TICKETS_PER_TYPE} tickets of each type.` }
    }
    if (quantity > 0) quantities.push({ ticketTypeId, quantity })
  }
  if (quantities.length === 0) return { ok: false, error: 'Choose at least one ticket.' }

  return { ok: true, ...buyer, tickets: quantities }
}

function isSeatList(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((id) => typeof id === 'string' && id.length > 0 && id.length <= 100)
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
