// Server only: tells the checkout whether a discount code works, without using it up.
import type { DiscountRepository } from '../data/DiscountRepository.ts'
import { discountProblem, discountStatus, normalizeDiscountCode, type DiscountCheckResult } from '../lib/discounts.ts'

export const MAX_TYPED_CODE_LENGTH = 64

/** `eventId` and `code` come straight from the browser, so both are checked here. */
export async function checkDiscountCode(
  eventId: unknown,
  code: unknown,
  { discounts, now = () => new Date() }: { discounts: DiscountRepository; now?: () => Date },
): Promise<DiscountCheckResult> {
  if (typeof eventId !== 'string' || typeof code !== 'string' || code.length > MAX_TYPED_CODE_LENGTH) {
    return { ok: false, error: discountProblem('not-found') }
  }
  const wanted = normalizeDiscountCode(code)
  if (!wanted) return { ok: false, error: 'Enter a discount code.' }
  const discount = await discounts.getCode(eventId, wanted)
  if (!discount) return { ok: false, error: discountProblem('not-found') }
  const status = discountStatus(discount, now())
  if (status !== 'active') return { ok: false, error: discountProblem(status) }
  return { ok: true, code: discount.code, percentOff: discount.percentOff }
}
