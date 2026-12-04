// Checkout rules shared by the browser (instant feedback) and the server (the real check).
import type { TicketType } from '../data/types'

/** The most tickets of one type a single order may contain. */
export const MAX_TICKETS_PER_TYPE = 10
export const MAX_NAME_LENGTH = 100
export const MAX_EMAIL_LENGTH = 254

/** Ticket type id -> how many. */
export type TicketSelection = Record<string, number>

/** Exactly one of `tickets` (events without a seat map) and `seats` (seated events) is given. */
export interface PlaceOrderRequest {
  eventId: string
  name: string
  email: string
  /** Quantities per ticket type, for events without a seat map. */
  tickets?: TicketSelection
  /** Seat ids, for events with a seat map. */
  seats?: string[]
  /** A discount code the buyer typed, in any case; it takes its percent off the whole order. */
  discountCode?: string
}

export type PlaceOrderResult =
  | { ok: true; orderId: string }
  | {
      ok: false
      error: string
      /** The current counts, e.g. after someone else bought the last tickets. */
      ticketTypes?: TicketType[]
      /** For a seated event: every seat now taken, e.g. after someone else bought a picked seat. */
      takenSeatIds?: string[]
      /** The discount code no longer works (expired or used up meanwhile): nothing was bought. */
      discountRejected?: true
    }

export interface BuyerErrors {
  name?: string
  email?: string
}

// Deliberately simple: something@something.tld, no spaces.
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/

export function validateBuyer({ name, email }: { name: string; email: string }): BuyerErrors {
  const errors: BuyerErrors = {}
  const trimmedName = name.trim()
  if (!trimmedName) errors.name = 'Enter your name.'
  else if (trimmedName.length > MAX_NAME_LENGTH) errors.name = `Use at most ${MAX_NAME_LENGTH} characters.`
  const emailError = validateEmail(email)
  if (emailError) errors.email = emailError
  return errors
}

/** The problem with an email address as typed, or undefined when it looks right. */
export function validateEmail(email: string): string | undefined {
  const trimmed = email.trim()
  if (!trimmed) return 'Enter your email address.'
  if (trimmed.length > MAX_EMAIL_LENGTH || !EMAIL_PATTERN.test(trimmed)) {
    return 'Enter a valid email address, like name@example.com.'
  }
  return undefined
}

/** How many of this type can be picked right now: 0 when sold out. */
export function maxSelectable(ticketType: Pick<TicketType, 'available'>): number {
  return Math.max(0, Math.min(ticketType.available, MAX_TICKETS_PER_TYPE))
}

export function countTickets(selection: TicketSelection): number {
  return Object.values(selection).reduce((sum, quantity) => sum + quantity, 0)
}

export function totalCents(ticketTypes: readonly Pick<TicketType, 'id' | 'priceCents'>[], selection: TicketSelection): number {
  return ticketTypes.reduce((sum, t) => sum + t.priceCents * (selection[t.id] ?? 0), 0)
}
