// The organizer's "New discount code" form: reading and checking it. Shared by the server and the page.
import type { DiscountCode } from '../data/types.ts'
import { DISCOUNT_CODE_PATTERN, MAX_DISCOUNT_USES, normalizeDiscountCode } from '../lib/discounts.ts'
import { isoToZonedLocal, zonedLocalToIso } from '../lib/time.ts'
import { field, type FormBody, type FormErrors } from './forms.ts'

export interface DiscountFormValues {
  code: string
  /** As typed, e.g. "20". */
  percentOff: string
  /** As typed, e.g. "50". */
  maxUses: string
  /** "YYYY-MM-DD", what a date input holds. */
  lastDay: string
}

export function emptyDiscountValues(): DiscountFormValues {
  return { code: '', percentOff: '', maxUses: '', lastDay: '' }
}

export function readDiscountForm(body: FormBody): DiscountFormValues {
  return {
    code: normalizeDiscountCode(field(body, 'code')),
    percentOff: field(body, 'percentOff'),
    maxUses: field(body, 'maxUses'),
    lastDay: field(body, 'lastDay'),
  }
}

/** Today's date in the time zone, "YYYY-MM-DD". */
export function todayIn(timeZone: string, now: Date): string {
  return isoToZonedLocal(now.toISOString(), timeZone).slice(0, 10)
}

const DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/

/** The moment `day` ends in the time zone (the next day's first minute), as ISO UTC; null for a malformed day. */
export function endOfDay(day: string, timeZone: string): string | null {
  const match = DAY_PATTERN.exec(day)
  if (!match) return null
  const [, y, m, d] = match.map(Number) as [number, number, number, number]
  const date = new Date(Date.UTC(y, m - 1, d))
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== d) return null
  const next = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10)
  // In the few zones where clocks jump at midnight, the day starts at 01:00.
  const start = zonedLocalToIso(`${next}T00:00`, timeZone) ?? zonedLocalToIso(`${next}T01:00`, timeZone)
  return start && new Date(start).toISOString()
}

const WHOLE_NUMBER = /^\d{1,9}$/

export type DiscountFormResult = { ok: true; discount: DiscountCode } | { ok: false; errors: FormErrors }

/** Checks the form and builds the code for `event`; `lastDay` is read in the event's time zone. */
export function validateDiscountForm(
  values: DiscountFormValues,
  { eventId, timeZone, now }: { eventId: string; timeZone: string; now: Date },
): DiscountFormResult {
  const errors: FormErrors = {}

  if (!values.code) errors.code = 'Enter a code, like EARLY20.'
  else if (!DISCOUNT_CODE_PATTERN.test(values.code)) {
    errors.code = 'Use 3 to 32 letters, digits, “-” or “_”, starting with a letter or digit.'
  }

  const percentOff = Number(values.percentOff)
  if (!values.percentOff) errors.percentOff = 'Enter how many percent the code takes off.'
  else if (!WHOLE_NUMBER.test(values.percentOff) || percentOff < 1 || percentOff > 100) {
    errors.percentOff = 'Enter a whole number from 1 to 100.'
  }

  const maxUses = Number(values.maxUses)
  if (!values.maxUses) errors.maxUses = 'Enter how many times the code can be used.'
  else if (!WHOLE_NUMBER.test(values.maxUses) || maxUses < 1 || maxUses > MAX_DISCOUNT_USES) {
    errors.maxUses = `Enter a whole number from 1 to ${MAX_DISCOUNT_USES.toLocaleString('en-US')}.`
  }

  const expiresAt = endOfDay(values.lastDay, timeZone)
  if (!values.lastDay) errors.lastDay = 'Pick the last day the code works.'
  else if (!expiresAt) errors.lastDay = 'Enter a date like 2027-01-31.'
  else if (values.lastDay < todayIn(timeZone, now)) errors.lastDay = 'Pick today or a later day.'

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return {
    ok: true,
    discount: {
      eventId,
      code: values.code,
      percentOff,
      maxUses,
      uses: 0,
      lastDay: values.lastDay,
      expiresAt: expiresAt!,
      createdAt: now.toISOString(),
    },
  }
}
