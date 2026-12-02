// Seat map rules shared by the browser (the seat picker) and the server (placing orders, the data layer).
import type { Event, OrderLine, Seat, SeatMap, SeatRow, SeatSection, TicketType } from '../data/types.ts'

/** The most seats a single order may contain. */
export const MAX_SEATS_PER_ORDER = 10

/** A seat with the section and row it sits in. */
export interface PlacedSeat {
  seat: Seat
  section: SeatSection
  row: SeatRow
}

/** Whether buyers of this event pick seats on a map instead of quantities. */
export function isSeated(event: Pick<Event, 'venue'>): boolean {
  return (event.venue.seatMap?.sections.length ?? 0) > 0
}

/** Every seat of the map, section by section, row by row, left to right. */
export function listSeats(seatMap: SeatMap | undefined): PlacedSeat[] {
  if (!seatMap) return []
  return seatMap.sections.flatMap((section) => section.rows.flatMap((row) => row.seats.map((seat) => ({ seat, section, row }))))
}

/** Seat id -> the seat with its section and row. */
export function indexSeats(seatMap: SeatMap | undefined): Map<string, PlacedSeat> {
  return new Map(listSeats(seatMap).map((placed) => [placed.seat.id, placed]))
}

/** How people read a seat, e.g. "Stalls, row A, seat 5". */
export function seatLabel({ seat, section, row }: PlacedSeat): string {
  return `${section.name}, row ${row.label}, seat ${seat.number}`
}

/**
 * How many seats of each ticket type are still free: what `TicketType.available` holds for a seated event.
 * Types without seats get 0.
 */
export function freeSeatCounts(
  ticketTypes: readonly Pick<TicketType, 'id'>[],
  seatMap: SeatMap | undefined,
  takenSeatIds: readonly string[] = [],
): Record<string, number> {
  const taken = new Set(takenSeatIds)
  const counts: Record<string, number> = Object.fromEntries(ticketTypes.map((t) => [t.id, 0]))
  for (const { seat } of listSeats(seatMap)) {
    if (!taken.has(seat.id) && seat.ticketTypeId in counts) counts[seat.ticketTypeId]! += 1
  }
  return counts
}

/**
 * The order lines for these seats: one per ticket type, in the event's type order, each listing its seats in map
 * order. Unknown seats are left out.
 */
export function seatOrderLines(
  event: { venue: Pick<Event['venue'], 'seatMap'>; ticketTypes: readonly Pick<TicketType, 'id' | 'name' | 'priceCents'>[] },
  seatIds: readonly string[],
): OrderLine[] {
  const picked = new Set(seatIds)
  const placed = listSeats(event.venue.seatMap).filter(({ seat }) => picked.has(seat.id))
  return event.ticketTypes.flatMap((ticketType) => {
    const seats = placed.filter(({ seat }) => seat.ticketTypeId === ticketType.id)
    if (seats.length === 0) return []
    return [
      {
        ticketTypeId: ticketType.id,
        name: ticketType.name,
        unitPriceCents: ticketType.priceCents,
        quantity: seats.length,
        seats: seats.map((p) => ({ id: p.seat.id, label: seatLabel(p) })),
      },
    ]
  })
}

/**
 * What is wrong with an event's seat map, as messages; empty when it is fine. Checks that seat ids are unique, every
 * seat's ticket type exists, taken seats exist, and each type's `available` matches its free seats.
 */
export function validateSeatMap(event: Pick<Event, 'venue' | 'ticketTypes' | 'takenSeatIds'>): string[] {
  const { seatMap } = event.venue
  if (!seatMap) return event.takenSeatIds?.length ? ['Taken seats are listed, but the venue has no seat map.'] : []

  const errors: string[] = []
  const typeIds = new Set(event.ticketTypes.map((t) => t.id))
  const seen = new Set<string>()
  for (const placed of listSeats(seatMap)) {
    const { id, ticketTypeId } = placed.seat
    if (seen.has(id)) errors.push(`Seat id "${id}" is used more than once.`)
    seen.add(id)
    if (!typeIds.has(ticketTypeId)) errors.push(`${seatLabel(placed)} has an unknown ticket type "${ticketTypeId}".`)
  }
  for (const id of event.takenSeatIds ?? []) {
    if (!seen.has(id)) errors.push(`Taken seat "${id}" is not on the seat map.`)
  }
  const free = freeSeatCounts(event.ticketTypes, seatMap, event.takenSeatIds)
  for (const t of event.ticketTypes) {
    if (t.available !== free[t.id]) {
      errors.push(`Ticket type "${t.id}" has available ${t.available}, but ${free[t.id]} free seats.`)
    }
  }
  return errors
}
