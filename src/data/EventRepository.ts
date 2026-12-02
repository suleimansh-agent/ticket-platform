import type { Event } from './types'

/** How many tickets of one type to take or give back. */
export interface TicketQuantity {
  ticketTypeId: string
  /** A positive integer. */
  quantity: number
}

export type ReserveTicketsResult =
  /** The tickets were taken; `event` is the event after the change. */
  | { ok: true; event: Event }
  | { ok: false; reason: 'event-not-found' }
  /** Nothing was taken; `event` is the current state, e.g. to show what is left. */
  | { ok: false; reason: 'unknown-ticket-type' | 'not-enough-tickets'; event: Event }

/**
 * Storage-agnostic access to events. Pages only talk to this interface,
 * so the in-memory store can be replaced by a real database later.
 */
export interface EventRepository {
  /** All events, soonest first. */
  listEvents(): Promise<Event[]>
  getEvent(id: string): Promise<Event | undefined>
  /** Insert or replace an event by id. */
  saveEvent(event: Event): Promise<void>
  /**
   * Takes tickets out of the available counts, all or nothing: if any type is unknown or has fewer
   * tickets left than asked for, nothing changes. Must be atomic (a transaction in a real database),
   * so two buyers can never get the same last ticket.
   */
  reserveTickets(eventId: string, tickets: readonly TicketQuantity[]): Promise<ReserveTicketsResult>
  /** Puts tickets taken by `reserveTickets` back, e.g. when the order could not be saved. */
  releaseTickets(eventId: string, tickets: readonly TicketQuantity[]): Promise<void>
}
