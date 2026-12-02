import type { EventRepository, ReserveTicketsResult, TicketQuantity } from './EventRepository.ts'
import type { Event } from './types.ts'

/** Keeps events in process memory. Data resets when the server restarts. */
export class InMemoryEventRepository implements EventRepository {
  private readonly events = new Map<string, Event>()

  constructor(initial: readonly Event[] = []) {
    for (const event of initial) this.events.set(event.id, structuredClone(event))
  }

  async listEvents(): Promise<Event[]> {
    return [...this.events.values()]
      .sort((a, b) => Date.parse(a.startsAt) - Date.parse(b.startsAt))
      .map((event) => structuredClone(event))
  }

  async getEvent(id: string): Promise<Event | undefined> {
    const event = this.events.get(id)
    return event && structuredClone(event)
  }

  async listEventsByOrganizer(organizerId: string): Promise<Event[]> {
    return (await this.listEvents()).filter((event) => event.organizerId === organizerId)
  }

  async saveEvent(event: Event): Promise<void> {
    this.events.set(event.id, structuredClone(event))
  }

  // Synchronous between read and write, like reserveTickets below.
  async updateEvent(id: string, update: (current: Event) => Event | null): Promise<Event | undefined> {
    const current = this.events.get(id)
    const next = current && update(structuredClone(current))
    if (!next) return undefined
    this.events.set(next.id, structuredClone(next))
    return structuredClone(next)
  }

  // Check and update run synchronously (no await in between), so concurrent
  // reservations cannot interleave in this single-threaded store.
  async reserveTickets(eventId: string, tickets: readonly TicketQuantity[]): Promise<ReserveTicketsResult> {
    const event = this.events.get(eventId)
    if (!event) return { ok: false, reason: 'event-not-found' }

    const wanted = sumByType(tickets)
    for (const [ticketTypeId, quantity] of wanted) {
      const ticketType = event.ticketTypes.find((t) => t.id === ticketTypeId)
      if (!ticketType) return { ok: false, reason: 'unknown-ticket-type', event: structuredClone(event) }
      if (quantity > ticketType.available) {
        return { ok: false, reason: 'not-enough-tickets', event: structuredClone(event) }
      }
    }
    for (const ticketType of event.ticketTypes) ticketType.available -= wanted.get(ticketType.id) ?? 0
    return { ok: true, event: structuredClone(event) }
  }

  async releaseTickets(eventId: string, tickets: readonly TicketQuantity[]): Promise<void> {
    const event = this.events.get(eventId)
    if (!event) return
    const released = sumByType(tickets)
    for (const ticketType of event.ticketTypes) ticketType.available += released.get(ticketType.id) ?? 0
  }
}

function sumByType(tickets: readonly TicketQuantity[]): Map<string, number> {
  const sums = new Map<string, number>()
  for (const { ticketTypeId, quantity } of tickets) {
    sums.set(ticketTypeId, (sums.get(ticketTypeId) ?? 0) + quantity)
  }
  return sums
}
