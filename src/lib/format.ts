const LOCALE = 'en-US'

/** Formats an amount in minor units, e.g. formatPrice(2500, 'EUR') -> "€25.00". */
export function formatPrice(cents: number, currency: string): string {
  return new Intl.NumberFormat(LOCALE, { style: 'currency', currency }).format(cents / 100)
}

/**
 * Formats a start time in the venue's time zone, so the server-rendered HTML
 * and the hydrated client always agree regardless of where they run.
 */
export function formatEventDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(iso))
}

/** A day in the given time zone, e.g. "Dec 1, 2026". */
export function formatDate(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, { day: 'numeric', month: 'short', year: 'numeric', timeZone }).format(new Date(iso))
}

/** A moment in the given time zone, without the weekday, e.g. "Dec 1, 2026, 6:42 PM". */
export function formatDateTime(iso: string, timeZone: string): string {
  return new Intl.DateTimeFormat(LOCALE, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZone,
  }).format(new Date(iso))
}
