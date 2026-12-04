// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { openDatabase } from './database'
import type { DiscountRepository } from './DiscountRepository'
import { InMemoryDiscountRepository } from './InMemoryDiscountRepository'
import { SqliteDiscountRepository } from './SqliteDiscountRepository'
import type { DiscountCode } from './types'

const stores: [string, () => DiscountRepository][] = [
  ['InMemoryDiscountRepository', () => new InMemoryDiscountRepository()],
  ['SqliteDiscountRepository', () => new SqliteDiscountRepository(openDatabase(':memory:'))],
]

const early = (overrides: Partial<DiscountCode> = {}): DiscountCode => ({
  eventId: 'gig',
  code: 'EARLY20',
  percentOff: 20,
  maxUses: 2,
  uses: 0,
  lastDay: '2026-12-31',
  expiresAt: '2026-12-31T23:00:00.000Z',
  createdAt: '2026-12-01T10:00:00.000Z',
  ...overrides,
})

const before = new Date('2026-12-10T12:00:00Z')

describe.each(stores)('%s', (_, makeStore) => {
  it('stores codes per event and lists them oldest first', async () => {
    const repo = makeStore()
    expect(await repo.createCode(early())).toBe(true)
    expect(await repo.createCode(early({ code: 'VIP50', createdAt: '2026-12-02T10:00:00.000Z' }))).toBe(true)
    expect(await repo.createCode(early({ eventId: 'other' }))).toBe(true)
    expect((await repo.listCodes('gig')).map((d) => d.code)).toEqual(['EARLY20', 'VIP50'])
    expect(await repo.getCode('gig', 'EARLY20')).toEqual(early())
    expect(await repo.listCodes('nothing')).toEqual([])
  })

  it('refuses a code the event already has, keeping the first', async () => {
    const repo = makeStore()
    await repo.createCode(early())
    expect(await repo.createCode(early({ percentOff: 90 }))).toBe(false)
    expect((await repo.getCode('gig', 'EARLY20'))?.percentOff).toBe(20)
  })

  it('counts uses up to the limit, then says it is used up', async () => {
    const repo = makeStore()
    await repo.createCode(early())
    expect(await repo.redeem('gig', 'EARLY20', before)).toEqual({ ok: true, discount: early({ uses: 1 }) })
    expect(await repo.redeem('gig', 'EARLY20', before)).toMatchObject({ ok: true, discount: { uses: 2 } })
    expect(await repo.redeem('gig', 'EARLY20', before)).toEqual({ ok: false, reason: 'used-up' })
    expect((await repo.getCode('gig', 'EARLY20'))?.uses).toBe(2)
  })

  it('gives a use back', async () => {
    const repo = makeStore()
    await repo.createCode(early({ uses: 2 }))
    await repo.release('gig', 'EARLY20')
    expect((await repo.getCode('gig', 'EARLY20'))?.uses).toBe(1)
    await repo.release('gig', 'EARLY20')
    await repo.release('gig', 'EARLY20')
    expect((await repo.getCode('gig', 'EARLY20'))?.uses).toBe(0)
  })

  it('refuses an expired code from the moment it expires, and an unknown one', async () => {
    const repo = makeStore()
    await repo.createCode(early())
    expect(await repo.redeem('gig', 'EARLY20', new Date('2026-12-31T23:00:00Z'))).toEqual({ ok: false, reason: 'expired' })
    expect(await repo.redeem('gig', 'early20', before)).toEqual({ ok: false, reason: 'not-found' })
    expect(await repo.redeem('other', 'EARLY20', before)).toEqual({ ok: false, reason: 'not-found' })
    expect((await repo.getCode('gig', 'EARLY20'))?.uses).toBe(0)
  })

  it('never lets more orders than allowed use a code, even all at once', async () => {
    const repo = makeStore()
    await repo.createCode(early({ maxUses: 3 }))
    const results = await Promise.all(Array.from({ length: 10 }, () => repo.redeem('gig', 'EARLY20', before)))
    expect(results.filter((r) => r.ok)).toHaveLength(3)
    expect((await repo.getCode('gig', 'EARLY20'))?.uses).toBe(3)
  })
})
