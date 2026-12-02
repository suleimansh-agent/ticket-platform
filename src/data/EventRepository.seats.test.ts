// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { seatedEvent } from '../test/seatedEvent'
import { openDatabase } from './database'
import type { EventRepository } from './EventRepository'
import { InMemoryEventRepository } from './InMemoryEventRepository'
import { sampleEvents } from './sampleEvents'
import { SqliteEventRepository } from './SqliteEventRepository'
import type { Event } from './types'

const stores: [string, (events: Event[]) => EventRepository][] = [
  ['InMemoryEventRepository', (events) => new InMemoryEventRepository(events)],
  [
    'SqliteEventRepository',
    (events) => {
      const repo = new SqliteEventRepository(openDatabase(':memory:'))
      repo.seedIfEmpty(events)
      return repo
    },
  ],
]

describe.each(stores)('%s seats', (_, makeStore) => {
  function setup() {
    const repo = makeStore([seatedEvent(), sampleEvents[0]!])
    const state = async () => {
      const event = (await repo.getEvent('recital'))!
      return {
        taken: event.takenSeatIds,
        available: Object.fromEntries(event.ticketTypes.map((t) => [t.id, t.available])),
      }
    }
    return { repo, state }
  }

  it('takes free seats and lowers their types’ counts', async () => {
    const { repo, state } = setup()
    const result = await repo.reserveSeats('recital', ['stalls-A-1', 'stalls-B-3'])
    expect(result).toMatchObject({ ok: true, event: { takenSeatIds: ['stalls-A-2', 'stalls-A-1', 'stalls-B-3'] } })
    expect(await state()).toEqual({
      taken: ['stalls-A-2', 'stalls-A-1', 'stalls-B-3'],
      available: { vip: 1, regular: 4 },
    })
  })

  it('takes nothing when one seat is taken, and names exactly the taken ones', async () => {
    const { repo, state } = setup()
    const result = await repo.reserveSeats('recital', ['stalls-A-1', 'stalls-A-2', 'stalls-B-1'])
    expect(result).toMatchObject({ ok: false, reason: 'seats-taken', seatIds: ['stalls-A-2'] })
    expect(await state()).toEqual({ taken: ['stalls-A-2'], available: { vip: 2, regular: 5 } })
  })

  it('refuses unknown seats, events without a seat map and unknown events', async () => {
    const { repo, state } = setup()
    expect(await repo.reserveSeats('recital', ['stalls-A-1', 'stalls-Z-9'])).toMatchObject({
      ok: false,
      reason: 'unknown-seat',
      seatIds: ['stalls-Z-9'],
    })
    expect(await repo.reserveSeats(sampleEvents[0]!.id, ['x'])).toMatchObject({ ok: false, reason: 'not-seated' })
    expect(await repo.reserveSeats('nope', ['x'])).toEqual({ ok: false, reason: 'event-not-found' })
    expect(await state()).toEqual({ taken: ['stalls-A-2'], available: { vip: 2, regular: 5 } })
  })

  it('never sells one seat twice, even to buyers at the same moment', async () => {
    const { repo, state } = setup()
    const results = await Promise.all([
      repo.reserveSeats('recital', ['stalls-B-1', 'stalls-B-2']),
      repo.reserveSeats('recital', ['stalls-B-2']),
      repo.reserveSeats('recital', ['stalls-B-2', 'balcony-A-1']),
    ])
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(await state()).toEqual({ taken: ['stalls-A-2', 'stalls-B-1', 'stalls-B-2'], available: { vip: 2, regular: 3 } })
  })

  it('counts a seat asked for twice once', async () => {
    const { repo, state } = setup()
    await repo.reserveSeats('recital', ['stalls-B-1', 'stalls-B-1'])
    expect(await state()).toEqual({ taken: ['stalls-A-2', 'stalls-B-1'], available: { vip: 2, regular: 4 } })
  })

  it('gives seats back', async () => {
    const { repo, state } = setup()
    await repo.reserveSeats('recital', ['stalls-A-1', 'stalls-B-1'])
    await repo.releaseSeats('recital', ['stalls-A-1', 'stalls-B-1', 'balcony-A-1'])
    expect(await state()).toEqual({ taken: ['stalls-A-2'], available: { vip: 2, regular: 5 } })
  })

  it('does not sell a seated event by quantity', async () => {
    const { repo, state } = setup()
    expect(await repo.reserveTickets('recital', [{ ticketTypeId: 'regular', quantity: 1 }])).toMatchObject({
      ok: false,
      reason: 'seated-event',
    })
    expect(await state()).toEqual({ taken: ['stalls-A-2'], available: { vip: 2, regular: 5 } })
  })
})
