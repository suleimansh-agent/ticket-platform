// @vitest-environment node
import { describe, expect, it } from 'vitest'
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

const makeEvent = (overrides: Partial<Event> = {}): Event => ({ ...structuredClone(sampleEvents[0]!), ...overrides })

describe.each(stores)('%s createEvent', (_, makeStore) => {
  it('inserts an event whose id is free', async () => {
    const repo = makeStore([makeEvent({ id: 'existing' })])
    const event = makeEvent({ id: 'new-one', name: 'New one' })
    expect(await repo.createEvent(event)).toBe(true)
    expect(await repo.getEvent('new-one')).toEqual(event)
    expect((await repo.listEvents()).map((e) => e.id).sort()).toEqual(['existing', 'new-one'])
  })

  it('changes nothing when the id is taken', async () => {
    const existing = makeEvent({ id: 'taken', name: 'First' })
    const repo = makeStore([existing])
    expect(await repo.createEvent(makeEvent({ id: 'taken', name: 'Second' }))).toBe(false)
    expect(await repo.getEvent('taken')).toEqual(existing)
    expect((await repo.listEvents()).map((e) => e.id)).toEqual(['taken'])
  })
})
