// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { openDatabase } from './database'
import { OrganizerRepository } from './OrganizerRepository'

describe('OrganizerRepository', () => {
  it('creates organizers with a case-insensitive unique email', async () => {
    const repo = new OrganizerRepository(openDatabase(':memory:'))
    const created = await repo.createOrganizer({ name: 'Alice', email: 'Alice@Example.com', passwordHash: 'h' })
    expect(created).toMatchObject({ name: 'Alice', email: 'alice@example.com' })
    expect(await repo.createOrganizer({ name: 'Again', email: 'ALICE@example.com', passwordHash: 'h' })).toBeNull()
    expect(await repo.findByEmail('alice@EXAMPLE.com')).toEqual({ ...created, passwordHash: 'h' })
    expect(await repo.findByEmail('nobody@example.com')).toBeUndefined()
  })

  it('resolves sessions until they are deleted or expire', async () => {
    let now = Date.parse('2027-01-01T00:00:00Z')
    const repo = new OrganizerRepository(openDatabase(':memory:'), () => now)
    const alice = (await repo.createOrganizer({ name: 'Alice', email: 'a@example.com', passwordHash: 'h' }))!

    const first = await repo.createSession(alice.id)
    expect(await repo.getOrganizerBySession(first.token)).toEqual(alice)
    expect(await repo.getOrganizerBySession('forged-token')).toBeUndefined()
    await repo.deleteSession(first.token)
    expect(await repo.getOrganizerBySession(first.token)).toBeUndefined()

    const second = await repo.createSession(alice.id)
    now = second.expiresAt.getTime()
    expect(await repo.getOrganizerBySession(second.token)).toBeUndefined()
  })
})
