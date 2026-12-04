import type { DatabaseSync } from 'node:sqlite'
import { transaction } from './database.ts'
import type { DiscountRepository, RedeemDiscountResult } from './DiscountRepository.ts'
import type { DiscountCode } from './types.ts'

const COLUMNS = 'event_id, code, percent_off, max_uses, uses, last_day, expires_at, created_at'

/** One row per code, keyed by (event, code); `uses` is counted up and down in place. */
export class SqliteDiscountRepository implements DiscountRepository {
  private readonly db: DatabaseSync

  constructor(db: DatabaseSync) {
    this.db = db
  }

  async listCodes(eventId: string): Promise<DiscountCode[]> {
    return this.db
      .prepare(`SELECT ${COLUMNS} FROM discount_codes WHERE event_id = ? ORDER BY created_at, rowid`)
      .all(eventId)
      .map(toDiscount)
  }

  async getCode(eventId: string, code: string): Promise<DiscountCode | undefined> {
    return this.find(eventId, code)
  }

  async createCode(d: DiscountCode): Promise<boolean> {
    const { changes } = this.db
      .prepare(
        `INSERT INTO discount_codes (${COLUMNS}) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT (event_id, code) DO NOTHING`,
      )
      .run(d.eventId, d.code, d.percentOff, d.maxUses, d.uses, d.lastDay, Date.parse(d.expiresAt), d.createdAt)
    return changes === 1
  }

  async redeem(eventId: string, code: string, at: Date): Promise<RedeemDiscountResult> {
    return transaction(this.db, (): RedeemDiscountResult => {
      const { changes } = this.db
        .prepare(
          'UPDATE discount_codes SET uses = uses + 1 WHERE event_id = ? AND code = ? AND uses < max_uses AND expires_at > ?',
        )
        .run(eventId, code, at.getTime())
      const discount = this.find(eventId, code)
      if (!discount) return { ok: false, reason: 'not-found' }
      if (changes === 1) return { ok: true, discount }
      return { ok: false, reason: Date.parse(discount.expiresAt) <= at.getTime() ? 'expired' : 'used-up' }
    })
  }

  async release(eventId: string, code: string): Promise<void> {
    this.db.prepare('UPDATE discount_codes SET uses = uses - 1 WHERE event_id = ? AND code = ? AND uses > 0').run(eventId, code)
  }

  private find(eventId: string, code: string): DiscountCode | undefined {
    const row = this.db.prepare(`SELECT ${COLUMNS} FROM discount_codes WHERE event_id = ? AND code = ?`).get(eventId, code)
    return row && toDiscount(row)
  }
}

function toDiscount(row: Record<string, unknown>): DiscountCode {
  return {
    eventId: row.event_id as string,
    code: row.code as string,
    percentOff: Number(row.percent_off),
    maxUses: Number(row.max_uses),
    uses: Number(row.uses),
    lastDay: row.last_day as string,
    expiresAt: new Date(Number(row.expires_at)).toISOString(),
    createdAt: row.created_at as string,
  }
}
