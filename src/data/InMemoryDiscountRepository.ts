import type { DiscountRepository, RedeemDiscountResult } from './DiscountRepository.ts'
import type { DiscountCode } from './types.ts'

/** Keeps discount codes in process memory. Data resets when the server restarts. */
export class InMemoryDiscountRepository implements DiscountRepository {
  private readonly codes = new Map<string, DiscountCode>()

  constructor(initial: readonly DiscountCode[] = []) {
    for (const discount of initial) this.codes.set(key(discount.eventId, discount.code), structuredClone(discount))
  }

  async listCodes(eventId: string): Promise<DiscountCode[]> {
    return [...this.codes.values()].filter((d) => d.eventId === eventId).map((d) => structuredClone(d))
  }

  async getCode(eventId: string, code: string): Promise<DiscountCode | undefined> {
    const discount = this.codes.get(key(eventId, code))
    return discount && structuredClone(discount)
  }

  async createCode(discount: DiscountCode): Promise<boolean> {
    const k = key(discount.eventId, discount.code)
    if (this.codes.has(k)) return false
    this.codes.set(k, structuredClone(discount))
    return true
  }

  async redeem(eventId: string, code: string, at: Date): Promise<RedeemDiscountResult> {
    const discount = this.codes.get(key(eventId, code))
    if (!discount) return { ok: false, reason: 'not-found' }
    if (Date.parse(discount.expiresAt) <= at.getTime()) return { ok: false, reason: 'expired' }
    if (discount.uses >= discount.maxUses) return { ok: false, reason: 'used-up' }
    discount.uses++
    return { ok: true, discount: structuredClone(discount) }
  }

  async release(eventId: string, code: string): Promise<void> {
    const discount = this.codes.get(key(eventId, code))
    if (discount && discount.uses > 0) discount.uses--
  }
}

const key = (eventId: string, code: string) => JSON.stringify([eventId, code])
