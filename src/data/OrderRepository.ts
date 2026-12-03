import type { Order } from './types.ts'

/** What `checkIn` did. A found order carries its `checkedInAt`. */
export type CheckInResult =
  | { status: 'checked-in'; order: Order }
  | { status: 'already-checked-in'; order: Order }
  | { status: 'not-found' }
  /** The order exists but is for another event; nothing changed. */
  | { status: 'other-event' }

/** Storage-agnostic access to orders, like `EventRepository` for events. */
export interface OrderRepository {
  /** Stores a new order. Throws if an order with the same id exists. */
  createOrder(order: Order): Promise<void>
  getOrder(id: string): Promise<Order | undefined>
  /** The orders bought with this email (ignoring case), newest first. */
  listOrdersByEmail(email: string): Promise<Order[]>
  /** The orders of one event, newest first, each with its `checkedInAt` once checked in. */
  listOrdersByEvent(eventId: string): Promise<Order[]>
  /**
   * Marks an order of event `eventId` as checked in at `at`, unless it already is. Atomic: of two check-ins of the
   * same order at once, one gets `checked-in` and the other `already-checked-in`, with the first one's time.
   */
  checkIn(orderId: string, eventId: string, at: Date): Promise<CheckInResult>
}
