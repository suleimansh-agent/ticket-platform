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
