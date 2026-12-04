// Discount code rules shared by the browser (showing the new total) and the server (the real check).
import type { DiscountCode } from '../data/types.ts'

/** 3 to 32 letters, digits, "-" or "_", starting with a letter or digit; stored in upper case. */
export const DISCOUNT_CODE_PATTERN = /^[A-Z0-9][A-Z0-9_-]{2,31}$/
export const MAX_DISCOUNT_USES = 100_000

/** How a code is stored and compared: trimmed, upper case. */
export function normalizeDiscountCode(code: string): string {
  return code.trim().toUpperCase()
}

/** What `percentOff` percent takes off `subtotalCents`, rounded to the nearest minor unit. */
export function discountAmountCents(subtotalCents: number, percentOff: number): number {
  return Math.round((subtotalCents * percentOff) / 100)
}

export type DiscountStatus = 'active' | 'expired' | 'used-up'

/** Whether the code still works at `now`. */
export function discountStatus(discount: Pick<DiscountCode, 'uses' | 'maxUses' | 'expiresAt'>, now: Date): DiscountStatus {
  if (Date.parse(discount.expiresAt) <= now.getTime()) return 'expired'
  if (discount.uses >= discount.maxUses) return 'used-up'
  return 'active'
}

/** What the buyer is told when a code doesn't work. */
export function discountProblem(reason: 'not-found' | DiscountStatus): string {
  switch (reason) {
    case 'expired':
      return 'This discount code has expired.'
    case 'used-up':
      return 'This discount code has been used up.'
    default:
      return 'This discount code doesn’t exist for this event. Check the spelling.'
  }
}

/** The answer to "does this code work?" at checkout, before paying. */
export type DiscountCheckResult = { ok: true; code: string; percentOff: number } | { ok: false; error: string }
