import type { DiscountCode } from './types.ts'

export type RedeemDiscountResult =
  /** One use was taken; `discount` is the code after the change. */
  | { ok: true; discount: DiscountCode }
  /** Nothing changed. */
  | { ok: false; reason: 'not-found' | 'expired' | 'used-up' }

/** Storage-agnostic access to events' discount codes, like `EventRepository` for events. Codes are matched exactly. */
export interface DiscountRepository {
  /** An event's codes, oldest first. */
  listCodes(eventId: string): Promise<DiscountCode[]>
  getCode(eventId: string, code: string): Promise<DiscountCode | undefined>
  /** Stores a new code. Resolves to false, changing nothing, when the event already has this code. */
  createCode(discount: DiscountCode): Promise<boolean>
  /**
   * Takes one use of the code if it works at `at` (not expired, not used up). Atomic: of two orders after the last
   * use at once, only one gets it.
   */
  redeem(eventId: string, code: string, at: Date): Promise<RedeemDiscountResult>
  /** Gives back a use taken by `redeem`, e.g. when the order could not be placed. */
  release(eventId: string, code: string): Promise<void>
}
