import type { DatabaseSync } from 'node:sqlite'
import { transaction } from './database.ts'
import { isSeated } from '../lib/seats.ts'
import type { EventRepository, ReserveSeatsResult, ReserveTicketsResult, TicketQuantity } from './EventRepository.ts'
import { releaseSeatsIn, reserveSeatsIn } from './seatReservations.ts'
import type { Event } from './types.ts'

/** Stores each event as JSON, with the columns needed for sorting and filtering alongside. */
export class SqliteEventRepository implements EventRepository {
  private readonly db: DatabaseSync

  constructor(db: DatabaseSync) {
    this.db = db
  }

  async listEvents(): Promise<Event[]> {
    const rows = this.db.prepare('SELECT data FROM events ORDER BY starts_at, id').all()
    return rows.map((row) => JSON.parse(row.data as string) as Event)
  }

  async getEvent(id: string): Promise<Event | undefined> {
    return this.read(id)
  }

  async listEventsByOrganizer(organizerId: string): Promise<Event[]> {
    const rows = this.db.prepare('SELECT data FROM events WHERE organizer_id = ? ORDER BY starts_at, id').all(organizerId)
    return rows.map((row) => JSON.parse(row.data as string) as Event)
  }

  async saveEvent(event: Event): Promise<void> {
    this.write(event)
  }

  async createEvent(event: Event): Promise<boolean> {
    const { changes } = this.db
      .prepare('INSERT INTO events (id, organizer_id, starts_at, data) VALUES (?, ?, ?, ?) ON CONFLICT (id) DO NOTHING')
      .run(event.id, event.organizerId ?? null, Date.parse(event.startsAt), JSON.stringify(event))
    return changes === 1
  }

  async updateEvent(id: string, update: (current: Event) => Event | null): Promise<Event | undefined> {
    return transaction(this.db, () => {
      const current = this.read(id)
      const next = current && update(current)
      if (!next) return undefined
      this.write(next)
      return next
    })
  }

  async reserveTickets(eventId: string, tickets: readonly TicketQuantity[]): Promise<ReserveTicketsResult> {
    return transaction(this.db, (): ReserveTicketsResult => {
      const event = this.read(eventId)
      if (!event) return { ok: false, reason: 'event-not-found' }
      if (isSeated(event)) return { ok: false, reason: 'seated-event', event }
      const wanted = sumByType(tickets)
      for (const [ticketTypeId, quantity] of wanted) {
        const ticketType = event.ticketTypes.find((t) => t.id === ticketTypeId)
        if (!ticketType) return { ok: false, reason: 'unknown-ticket-type', event }
        if (quantity > ticketType.available) return { ok: false, reason: 'not-enough-tickets', event }
      }
      for (const ticketType of event.ticketTypes) ticketType.available -= wanted.get(ticketType.id) ?? 0
      this.write(event)
      return { ok: true, event }
    })
  }

  async releaseTickets(eventId: string, tickets: readonly TicketQuantity[]): Promise<void> {
    transaction(this.db, () => {
      const event = this.read(eventId)
      if (!event) return
      const released = sumByType(tickets)
      for (const ticketType of event.ticketTypes) ticketType.available += released.get(ticketType.id) ?? 0
      this.write(event)
    })
  }

  // One transaction for the check and the update; the seat bookkeeping is shared with the in-memory store.
  async reserveSeats(eventId: string, seatIds: readonly string[]): Promise<ReserveSeatsResult> {
    return transaction(this.db, (): ReserveSeatsResult => {
      const event = this.read(eventId)
      if (!event) return { ok: false, reason: 'event-not-found' }
      const result = reserveSeatsIn(event, seatIds)
      if (result.ok) this.write(event)
      return result
    })
  }

  async releaseSeats(eventId: string, seatIds: readonly string[]): Promise<void> {
    transaction(this.db, () => {
      const event = this.read(eventId)
      if (!event) return
      releaseSeatsIn(event, seatIds)
      this.write(event)
    })
  }

  /** Inserts the given events if there are none yet (runs synchronously, before any read). */
  seedIfEmpty(events: readonly Event[]): void {
    if (this.db.prepare('SELECT 1 FROM events LIMIT 1').get() !== undefined) return
    for (const event of events) this.write(event)
  }

  private read(id: string): Event | undefined {
    const row = this.db.prepare('SELECT data FROM events WHERE id = ?').get(id)
    return row ? (JSON.parse(row.data as string) as Event) : undefined
  }

  private write(event: Event): void {
    this.db
      .prepare(
        `INSERT INTO events (id, organizer_id, starts_at, data) VALUES (?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET organizer_id = excluded.organizer_id, starts_at = excluded.starts_at, data = excluded.data`,
      )
      .run(event.id, event.organizerId ?? null, Date.parse(event.startsAt), JSON.stringify(event))
  }
}

function sumByType(tickets: readonly TicketQuantity[]): Map<string, number> {
  const sums = new Map<string, number>()
  for (const { ticketTypeId, quantity } of tickets) sums.set(ticketTypeId, (sums.get(ticketTypeId) ?? 0) + quantity)
  return sums
}
