import type { Event } from './types'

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
}
