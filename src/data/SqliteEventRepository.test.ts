// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { openDatabase } from './database'
import { OrganizerRepository } from './OrganizerRepository'
import { sampleEvents } from './sampleEvents'
import { SqliteEventRepository } from './SqliteEventRepository'
import type { Event } from './types'

const makeEvent = (overrides: Partial<Event> = {}): Event => ({ ...structuredClone(sampleEvents[0]!), ...overrides })

async function setup() {
  const db = openDatabase(':memory:')
  const organizers = new OrganizerRepository(db)
  const alice = (await organizers.createOrganizer({ name: 'Alice', email: 'alice@example.com', passwordHash: 'x' }))!
  const bob = (await organizers.createOrganizer({ name: 'Bob', email: 'bob@example.com', passwordHash: 'x' }))!
  return { repo: new SqliteEventRepository(db), alice, bob }
}

describe('SqliteEventRepository', () => {
  it('lists events soonest first across time zone offsets', async () => {
    const { repo } = await setup()
    await repo.saveEvent(makeEvent({ id: 'b', startsAt: '2027-01-01T09:00:00+00:00' }))
    await repo.saveEvent(makeEvent({ id: 'a', startsAt: '2027-01-01T10:00:00+02:00' }))
    await repo.saveEvent(makeEvent({ id: 'c', startsAt: '2027-05-01T10:00:00Z' }))
    expect((await repo.listEvents()).map((e) => e.id)).toEqual(['a', 'b', 'c'])
  })

  it('gets, inserts and replaces events by id', async () => {
    const { repo } = await setup()
    await repo.saveEvent(makeEvent({ id: 'x', name: 'Old' }))
    await repo.saveEvent(makeEvent({ id: 'x', name: 'New' }))
    expect((await repo.getEvent('x'))?.name).toBe('New')
    expect(await repo.getEvent('nope')).toBeUndefined()
    expect(await repo.listEvents()).toHaveLength(1)
  })

  it("lists only an organizer's own events", async () => {
    const { repo, alice, bob } = await setup()
    await repo.saveEvent(makeEvent({ id: 'alice-1', organizerId: alice.id }))
    await repo.saveEvent(makeEvent({ id: 'bob-1', organizerId: bob.id }))
    await repo.saveEvent(makeEvent({ id: 'sample' }))
    expect((await repo.listEventsByOrganizer(alice.id)).map((e) => e.id)).toEqual(['alice-1'])
    expect((await repo.getEvent('alice-1'))?.organizerId).toBe(alice.id)
  })

  it('seeds only an empty database', async () => {
    const { repo } = await setup()
    repo.seedIfEmpty(sampleEvents)
    repo.seedIfEmpty([makeEvent({ id: 'extra' })])
    expect(await repo.listEvents()).toHaveLength(sampleEvents.length)
  })
})

describe('SqliteEventRepository tickets', () => {
  const event = () =>
    makeEvent({
      id: 'gig',
      ticketTypes: [
        { id: 'a', name: 'A', priceCents: 100, available: 5, capacity: 5 },
        { id: 'b', name: 'B', priceCents: 200, available: 1, capacity: 1 },
      ],
    })

  it('reserves all or nothing and releases tickets', async () => {
    const { repo } = await setup()
    await repo.saveEvent(event())
    const taken = await repo.reserveTickets('gig', [{ ticketTypeId: 'a', quantity: 2 }, { ticketTypeId: 'a', quantity: 1 }])
    expect(taken.ok && taken.event.ticketTypes.map((t) => t.available)).toEqual([2, 1])

    expect(await repo.reserveTickets('gig', [{ ticketTypeId: 'a', quantity: 1 }, { ticketTypeId: 'b', quantity: 2 }])).toMatchObject({
      ok: false,
      reason: 'not-enough-tickets',
    })
    expect(await repo.reserveTickets('gig', [{ ticketTypeId: 'zzz', quantity: 1 }])).toMatchObject({ ok: false, reason: 'unknown-ticket-type' })
    expect(await repo.reserveTickets('nope', [{ ticketTypeId: 'a', quantity: 1 }])).toEqual({ ok: false, reason: 'event-not-found' })
    expect((await repo.getEvent('gig'))!.ticketTypes.map((t) => t.available)).toEqual([2, 1])

    await repo.releaseTickets('gig', [{ ticketTypeId: 'a', quantity: 3 }])
    expect((await repo.getEvent('gig'))!.ticketTypes.map((t) => t.available)).toEqual([5, 1])
  })

  it('never sells the last ticket twice to concurrent buyers', async () => {
    const { repo } = await setup()
    await repo.saveEvent(event())
    const results = await Promise.all([1, 2, 3].map(() => repo.reserveTickets('gig', [{ ticketTypeId: 'b', quantity: 1 }])))
    expect(results.filter((r) => r.ok)).toHaveLength(1)
  })

  it('updates an event from its current state, or not at all', async () => {
    const { repo } = await setup()
    await repo.saveEvent(event())
    await repo.reserveTickets('gig', [{ ticketTypeId: 'a', quantity: 2 }])
    const saved = await repo.updateEvent('gig', (current) => ({ ...current, name: `${current.name}!` }))
    expect(saved?.ticketTypes[0]?.available).toBe(3)
    expect(await repo.updateEvent('gig', () => null)).toBeUndefined()
    expect(await repo.updateEvent('nope', (current) => current)).toBeUndefined()
    expect((await repo.getEvent('gig'))?.name).toBe(saved?.name)
  })
})
