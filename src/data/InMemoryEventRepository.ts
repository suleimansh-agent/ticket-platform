import type { EventRepository } from './EventRepository'
import type { Event } from './types'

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

  async saveEvent(event: Event): Promise<void> {
    this.events.set(event.id, structuredClone(event))
  }
}
