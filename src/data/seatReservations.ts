// The seat bookkeeping both event stores share. Each store calls these inside its own atomic step
// (a synchronous block in memory, a transaction in SQLite).
import { indexSeats, isSeated } from '../lib/seats.ts'
import type { ReserveSeatsResult } from './EventRepository.ts'
import type { Event } from './types.ts'

/**
 * Marks the seats taken on `event` (changing it in place) and lowers their types' `available` counts, all or
 * nothing. On a refusal `event` is unchanged.
 */
export function reserveSeatsIn(event: Event, seatIds: readonly string[]): ReserveSeatsResult {
  const refuse = (reason: 'not-seated' | 'unknown-seat' | 'seats-taken', ids: string[]): ReserveSeatsResult => ({
    ok: false,
    reason,
    event,
    seatIds: ids,
  })
  if (!isSeated(event)) return refuse('not-seated', [...seatIds])

  const wanted = [...new Set(seatIds)]
  const seats = indexSeats(event.venue.seatMap)
  const unknown = wanted.filter((id) => !seats.has(id))
  if (unknown.length > 0) return refuse('unknown-seat', unknown)
  const taken = new Set(event.takenSeatIds)
  const alreadyTaken = wanted.filter((id) => taken.has(id))
  if (alreadyTaken.length > 0) return refuse('seats-taken', alreadyTaken)

  event.takenSeatIds = [...(event.takenSeatIds ?? []), ...wanted]
  adjustAvailable(event, wanted.map((id) => seats.get(id)!.seat.ticketTypeId), -1)
  return { ok: true, event }
}

/** Frees seats taken by `reserveSeatsIn` (changing `event` in place); seats that aren't taken are ignored. */
export function releaseSeatsIn(event: Event, seatIds: readonly string[]): void {
  if (!event.takenSeatIds) return
  const seats = indexSeats(event.venue.seatMap)
  const released = new Set(seatIds.filter((id) => event.takenSeatIds!.includes(id)))
  event.takenSeatIds = event.takenSeatIds.filter((id) => !released.has(id))
  adjustAvailable(event, [...released].flatMap((id) => seats.get(id)?.seat.ticketTypeId ?? []), +1)
}

/** Adds `delta` to the available count of the type of each seat in `ticketTypeIds` (one entry per seat). */
function adjustAvailable(event: Event, ticketTypeIds: readonly string[], delta: number): void {
  for (const id of ticketTypeIds) {
    const ticketType = event.ticketTypes.find((t) => t.id === id)
    if (ticketType) ticketType.available += delta
  }
}
