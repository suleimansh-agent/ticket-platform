import type { Event } from './types.ts'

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
  /** The event has a seat map: its tickets are sold seat by seat with `reserveSeats`. */
  | { ok: false; reason: 'seated-event'; event: Event }

export type ReserveSeatsResult =
  /** The seats were taken; `event` is the event after the change. */
  | { ok: true; event: Event }
  | { ok: false; reason: 'event-not-found' }
  /** Nothing was taken. `event` is the current state; `seatIds` are the requested seats that caused the refusal. */
  | { ok: false; reason: 'not-seated' | 'unknown-seat' | 'seats-taken'; event: Event; seatIds: string[] }

/**
 * Storage-agnostic access to events. Pages only talk to this interface,
 * so the in-memory store can be replaced by a real database later.
 */
export interface EventRepository {
  /** All events, soonest first. */
  listEvents(): Promise<Event[]>
  getEvent(id: string): Promise<Event | undefined>
  /** The events one organizer owns, soonest first. */
  listEventsByOrganizer(organizerId: string): Promise<Event[]>
  /** Insert or replace an event by id. */
  saveEvent(event: Event): Promise<void>
  /**
   * Inserts the event only when no event has its id, atomically. Resolves to false, changing nothing,
   * when the id is taken, so two events created at the same moment can never overwrite each other.
   */
  createEvent(event: Event): Promise<boolean>
  /**
   * Reads the event, computes its new version with `update` and saves it, atomically: no ticket sale
   * can happen in between, so `update` can derive availability from the current counts. `update`
   * returns null to change nothing. Resolves to the saved event, or undefined when nothing was saved.
   */
  updateEvent(id: string, update: (current: Event) => Event | null): Promise<Event | undefined>
  /**
   * Takes tickets out of the available counts, all or nothing: if any type is unknown or has fewer
   * tickets left than asked for, nothing changes. Must be atomic (a transaction in a real database),
   * so two buyers can never get the same last ticket.
   */
  reserveTickets(eventId: string, tickets: readonly TicketQuantity[]): Promise<ReserveTicketsResult>
  /** Puts tickets taken by `reserveTickets` back, e.g. when the order could not be saved. */
  releaseTickets(eventId: string, tickets: readonly TicketQuantity[]): Promise<void>
  /**
   * Sells these seats of a seated event, all or nothing: if any seat is unknown or already taken, nothing changes.
   * Adds them to `takenSeatIds` and lowers their ticket types' `available` counts. Must be atomic (in a real database,
   * one transaction with a unique constraint on (event, seat)), so two buyers can never get the same seat.
   */
  reserveSeats(eventId: string, seatIds: readonly string[]): Promise<ReserveSeatsResult>
  /** Puts seats taken by `reserveSeats` back, e.g. when the order could not be saved. */
  releaseSeats(eventId: string, seatIds: readonly string[]): Promise<void>
}
