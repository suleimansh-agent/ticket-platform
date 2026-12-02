import { describe, expect, it } from 'vitest'
import { InMemoryEventRepository } from './InMemoryEventRepository'
import { sampleEvents } from './sampleEvents'
import type { Event } from './types'

const makeEvent = (overrides: Partial<Event> = {}): Event => ({
  ...structuredClone(sampleEvents[0]!),
  ...overrides,
})

describe('InMemoryEventRepository', () => {
  it('lists events sorted by start time, soonest first', async () => {
    const repo = new InMemoryEventRepository([
      makeEvent({ id: 'later', startsAt: '2027-05-01T10:00:00Z' }),
      makeEvent({ id: 'sooner', startsAt: '2027-01-01T10:00:00Z' }),
    ])
    const ids = (await repo.listEvents()).map((e) => e.id)
    expect(ids).toEqual(['sooner', 'later'])
  })

  it('compares start times across time zone offsets', async () => {
    const repo = new InMemoryEventRepository([
      makeEvent({ id: 'a', startsAt: '2027-01-01T10:00:00+02:00' }), // 08:00Z
      makeEvent({ id: 'b', startsAt: '2027-01-01T09:00:00+00:00' }), // 09:00Z
    ])
    expect((await repo.listEvents()).map((e) => e.id)).toEqual(['a', 'b'])
  })

  it('gets an event by id and returns undefined for unknown ids', async () => {
    const repo = new InMemoryEventRepository(sampleEvents)
    expect((await repo.getEvent('frontend-summit-2027'))?.name).toBe('Frontend Summit 2027')
    expect(await repo.getEvent('nope')).toBeUndefined()
  })

  it('saves new events and replaces existing ones', async () => {
    const repo = new InMemoryEventRepository([makeEvent({ id: 'x', name: 'Old' })])
    await repo.saveEvent(makeEvent({ id: 'x', name: 'New' }))
    await repo.saveEvent(makeEvent({ id: 'y' }))
    expect((await repo.getEvent('x'))?.name).toBe('New')
    expect(await repo.listEvents()).toHaveLength(2)
  })

  it('does not leak internal state through returned objects', async () => {
    const seed = makeEvent({ id: 'x', name: 'Original' })
    const repo = new InMemoryEventRepository([seed])
    seed.name = 'Mutated seed'
    const fetched = (await repo.getEvent('x'))!
    fetched.name = 'Mutated copy'
    expect((await repo.getEvent('x'))?.name).toBe('Original')
  })
})

describe('InMemoryEventRepository tickets', () => {
  const event = (): Event =>
    makeEvent({
      id: 'gig',
      ticketTypes: [
        { id: 'regular', name: 'Regular', priceCents: 1000, available: 5 },
        { id: 'vip', name: 'VIP', priceCents: 5000, available: 1 },
      ],
    })
  const available = async (repo: InMemoryEventRepository) =>
    Object.fromEntries((await repo.getEvent('gig'))!.ticketTypes.map((t) => [t.id, t.available]))

  it('takes reserved tickets out of the available counts', async () => {
    const repo = new InMemoryEventRepository([event()])
    const result = await repo.reserveTickets('gig', [
      { ticketTypeId: 'regular', quantity: 2 },
      { ticketTypeId: 'vip', quantity: 1 },
    ])
    expect(result.ok).toBe(true)
    expect(await available(repo)).toEqual({ regular: 3, vip: 0 })
  })

  it('changes nothing when any type has too few tickets left', async () => {
    const repo = new InMemoryEventRepository([event()])
    const result = await repo.reserveTickets('gig', [
      { ticketTypeId: 'regular', quantity: 2 },
      { ticketTypeId: 'vip', quantity: 2 },
    ])
    expect(result).toMatchObject({ ok: false, reason: 'not-enough-tickets' })
    expect(await available(repo)).toEqual({ regular: 5, vip: 1 })
  })

  it('counts the same type listed twice together', async () => {
    const repo = new InMemoryEventRepository([event()])
    const result = await repo.reserveTickets('gig', [
      { ticketTypeId: 'vip', quantity: 1 },
      { ticketTypeId: 'vip', quantity: 1 },
    ])
    expect(result).toMatchObject({ ok: false, reason: 'not-enough-tickets' })
  })

  it('rejects unknown events and ticket types', async () => {
    const repo = new InMemoryEventRepository([event()])
    expect(await repo.reserveTickets('nope', [{ ticketTypeId: 'regular', quantity: 1 }])).toEqual({
      ok: false,
      reason: 'event-not-found',
    })
    expect(await repo.reserveTickets('gig', [{ ticketTypeId: 'balcony', quantity: 1 }])).toMatchObject({
      ok: false,
      reason: 'unknown-ticket-type',
    })
  })

  it('never sells the last ticket twice to concurrent buyers', async () => {
    const repo = new InMemoryEventRepository([event()])
    const results = await Promise.all(
      [1, 2, 3].map(() => repo.reserveTickets('gig', [{ ticketTypeId: 'vip', quantity: 1 }])),
    )
    expect(results.filter((r) => r.ok)).toHaveLength(1)
    expect(await available(repo)).toEqual({ regular: 5, vip: 0 })
  })

  it('puts released tickets back', async () => {
    const repo = new InMemoryEventRepository([event()])
    await repo.reserveTickets('gig', [{ ticketTypeId: 'regular', quantity: 4 }])
    await repo.releaseTickets('gig', [{ ticketTypeId: 'regular', quantity: 4 }])
    expect(await available(repo)).toEqual({ regular: 5, vip: 1 })
  })
})
