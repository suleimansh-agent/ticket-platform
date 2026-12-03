// Server only: checking an order in at the door of its event.
import type { OrderRepository } from '../data/OrderRepository.ts'
import type { OrderLine } from '../data/types.ts'
import { parseOrderCode } from './orderId.ts'

/** The order as door staff see it. */
export interface CheckedInOrder {
  id: string
  buyerName: string
  lines: OrderLine[]
  /** When it was first checked in (ISO 8601, UTC). */
  checkedInAt: string
}

/** What the check-in page shows after a code was sent. `code` is what was typed, for the message. */
export type CheckInOutcome =
  /** Nothing typed, or not shaped like an order number. */
  | { status: 'invalid'; code: string }
  | { status: 'not-found'; code: string }
  /** A real order, but for another event. */
  | { status: 'other-event'; code: string }
  | { status: 'checked-in'; code: string; order: CheckedInOrder }
  /** Used before: `order.checkedInAt` says when. */
  | { status: 'already-checked-in'; code: string; order: CheckedInOrder }

export interface CheckInDeps {
  orders: OrderRepository
  now?: () => Date
}

/** Checks in the order whose number was typed or pasted as `input`, if it belongs to event `eventId`. */
export async function checkInOrder(input: string, eventId: string, deps: CheckInDeps): Promise<CheckInOutcome> {
  const { orders, now = () => new Date() } = deps
  const code = input.trim().slice(0, 100)
  const orderId = parseOrderCode(code)
  if (!orderId) return { status: 'invalid', code }

  const result = await orders.checkIn(orderId, eventId, now())
  switch (result.status) {
    case 'not-found':
    case 'other-event':
      return { status: result.status, code }
    case 'checked-in':
    case 'already-checked-in': {
      const { id, buyer, lines, checkedInAt } = result.order
      return { status: result.status, code, order: { id, buyerName: buyer.name, lines, checkedInAt: checkedInAt! } }
    }
  }
}
