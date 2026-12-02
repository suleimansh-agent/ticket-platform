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
