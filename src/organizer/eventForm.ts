import type { Event, TicketType } from '../data/types.ts'
import { isValidTimeZone, isoToZonedLocal, zonedLocalToIso } from '../lib/time.ts'
import { field, fieldList, slugify, type FormBody, type FormErrors } from './forms.ts'

/** Currencies organizers can sell in; all use two decimal places, matching how prices are shown. */
export const CURRENCIES = ['EUR', 'GBP', 'USD', 'CHF', 'SEK', 'NOK', 'DKK', 'PLN', 'CZK', 'CAD', 'AUD'] as const

export const MAX_TICKET_TYPES = 20
export const MAX_TICKETS_FOR_SALE = 1_000_000

export interface TicketTypeValues {
  /** Empty for a ticket type added in this edit. */
  id: string
  name: string
  /** As typed, e.g. "25" or "25.50". */
  price: string
  /** How many tickets of this type are for sale in total, as typed. */
  quantity: string
}

export interface EventFormValues {
  name: string
  description: string
  /** Venue wall-clock time, "YYYY-MM-DDTHH:mm". */
  startsAt: string
  timeZone: string
  venueName: string
  venueCity: string
  venueAddress: string
  currency: string
  ticketTypes: TicketTypeValues[]
}

export function emptyEventValues(): EventFormValues {
  return {
    name: '',
    description: '',
    startsAt: '',
    timeZone: '',
    venueName: '',
    venueCity: '',
    venueAddress: '',
    currency: 'EUR',
    ticketTypes: [{ id: '', name: 'Standard', price: '', quantity: '' }],
  }
}

export function eventToFormValues(event: Event): EventFormValues {
  return {
    name: event.name,
    description: event.description,
    startsAt: isoToZonedLocal(event.startsAt, event.timeZone),
    timeZone: event.timeZone,
    venueName: event.venue.name,
    venueCity: event.venue.city,
    venueAddress: event.venue.address,
    currency: event.currency,
    ticketTypes: event.ticketTypes.map((t) => ({
      id: t.id,
      name: t.name,
      price: (t.priceCents / 100).toFixed(2),
      quantity: String(totalForSale(t)),
    })),
  }
}

/** Tickets of a type put on sale in total (events without a recorded capacity: what is left). */
export function totalForSale(ticketType: TicketType): number {
  return ticketType.capacity ?? ticketType.available
}

/** Tickets of a type sold so far (including ones being bought right now). */
export function ticketsSold(ticketType: TicketType): number {
  return Math.max(0, totalForSale(ticketType) - ticketType.available)
}

/** Reads the submitted form. Ticket rows come as repeated ticketId / ticketName / ticketPrice / ticketQuantity fields. */
export function readEventForm(body: FormBody): EventFormValues {
  const ids = fieldList(body, 'ticketId')
  const names = fieldList(body, 'ticketName')
  const prices = fieldList(body, 'ticketPrice')
  const quantities = fieldList(body, 'ticketQuantity')
  const rows = Math.max(ids.length, names.length, prices.length, quantities.length)
  const ticketTypes: TicketTypeValues[] = []
  for (let i = 0; i < rows; i++) {
    const row = { id: ids[i] ?? '', name: names[i] ?? '', price: prices[i] ?? '', quantity: quantities[i] ?? '' }
    if (row.name || row.price || row.quantity) ticketTypes.push(row) // blank rows are ignored
  }
  return {
    name: field(body, 'name'),
    description: field(body, 'description'),
    startsAt: field(body, 'startsAt'),
    timeZone: field(body, 'timeZone'),
    venueName: field(body, 'venueName'),
    venueCity: field(body, 'venueCity'),
    venueAddress: field(body, 'venueAddress'),
    currency: field(body, 'currency').toUpperCase(),
    ticketTypes,
  }
}

/** "25", "25.5" or "25.50" -> 2550; null when not a valid amount. */
export function parsePriceCents(price: string): number | null {
  const match = /^(\d{1,7})(?:[.,](\d{1,2}))?$/.exec(price)
  if (!match) return null
  return Number(match[1]) * 100 + Number((match[2] ?? '').padEnd(2, '0'))
}

interface ValidateOptions {
  /** The id for a new event, or the existing event's id. */
  id: string
  organizerId: string
  /** The event being edited, if any: keeps its ticket type ids and allows a past start time it already had. */
  existing?: Event
  now: Date
}

export type EventFormResult = { ok: true; event: Event } | { ok: false; errors: FormErrors }

export function validateEventForm(values: EventFormValues, options: ValidateOptions): EventFormResult {
  const errors: FormErrors = {}
  const required = (key: keyof EventFormValues, label: string, max: number) => {
    const value = values[key] as string
    if (!value) errors[key] = `Enter ${label}.`
    else if (value.length > max) errors[key] = `Keep this under ${max} characters.`
  }
  required('name', 'the event name', 120)
  required('description', 'a description', 5000)
  required('venueName', 'the venue name', 200)
  required('venueCity', 'the city', 200)
  required('venueAddress', 'the address', 200)

  if (!(CURRENCIES as readonly string[]).includes(values.currency)) errors.currency = 'Choose a currency.'

  let startsAt: string | null = null
  if (!isValidTimeZone(values.timeZone)) errors.timeZone = 'Choose the venue’s time zone.'
  if (!values.startsAt) errors.startsAt = 'Enter the date and time the event starts.'
  else if (!errors.timeZone) {
    startsAt = zonedLocalToIso(values.startsAt, values.timeZone)
    const unchanged = options.existing && startsAt !== null && Date.parse(startsAt) === Date.parse(options.existing.startsAt)
    if (!startsAt) errors.startsAt = 'This time does not exist in that time zone (clocks change). Pick another.'
    else if (Date.parse(startsAt) <= options.now.getTime() && !unchanged) errors.startsAt = 'The start time must be in the future.'
  }

  const existingIds = new Set(options.existing?.ticketTypes.map((t) => t.id))
  const usedIds = new Set<string>()
  const ticketTypes: TicketType[] = []
  if (values.ticketTypes.length === 0) errors.ticketTypes = 'Add at least one ticket type.'
  else if (values.ticketTypes.length > MAX_TICKET_TYPES) errors.ticketTypes = `Add at most ${MAX_TICKET_TYPES} ticket types.`
  values.ticketTypes.forEach((row, i) => {
    if (!row.name) errors[`ticketTypes.${i}.name`] = 'Enter a name.'
    else if (row.name.length > 80) errors[`ticketTypes.${i}.name`] = 'Keep this under 80 characters.'
    const priceCents = parsePriceCents(row.price)
    if (priceCents === null) errors[`ticketTypes.${i}.price`] = 'Enter a price like 25 or 25.50.'
    const quantity = /^\d{1,7}$/.test(row.quantity) ? Number(row.quantity) : null
    if (quantity === null || quantity > MAX_TICKETS_FOR_SALE) {
      errors[`ticketTypes.${i}.quantity`] = 'Enter how many tickets are for sale, e.g. 100.'
    }

    // Keep ids of existing ticket types (future orders will point at them); never trust other ids.
    let id = existingIds.has(row.id) && !usedIds.has(row.id) ? row.id : slugify(row.name, 'ticket')
    for (let n = 2; usedIds.has(id) || (id !== row.id && existingIds.has(id)); n++) id = `${slugify(row.name, 'ticket')}-${n}`
    usedIds.add(id)
    // For a new event nothing is sold yet; edits go through applyEventEdit, which counts what was sold.
    ticketTypes.push({ id, name: row.name, priceCents: priceCents ?? 0, available: quantity ?? 0, capacity: quantity ?? 0 })
  })

  if (Object.keys(errors).length > 0 || !startsAt) return { ok: false, errors }
  return {
    ok: true,
    event: {
      id: options.id,
      name: values.name,
      description: values.description,
      startsAt,
      timeZone: values.timeZone,
      venue: { name: values.venueName, city: values.venueCity, address: values.venueAddress },
      currency: values.currency,
      ticketTypes,
      organizerId: options.organizerId,
    },
  }
}

/**
 * Applies an organizer's edit (`edited`, from validateEventForm) to the event as it is stored right now,
 * keeping what has been sold: each ticket type's `available` becomes its new total minus the tickets sold.
 * Run it inside EventRepository.updateEvent so no sale happens between reading and saving.
 */
export function applyEventEdit(current: Event, edited: Event): EventFormResult {
  const errors: FormErrors = {}
  const currentTypes = new Map(current.ticketTypes.map((t) => [t.id, t]))

  const ticketTypes = edited.ticketTypes.map((ticketType, i): TicketType => {
    const existing = currentTypes.get(ticketType.id)
    const sold = existing ? ticketsSold(existing) : 0
    const capacity = ticketType.capacity ?? ticketType.available
    if (capacity < sold) {
      errors[`ticketTypes.${i}.quantity`] = `${sold} already sold, so enter at least ${sold}.`
    }
    return { ...ticketType, capacity, available: Math.max(0, capacity - sold) }
  })

  const kept = new Set(ticketTypes.map((t) => t.id))
  const removedWithSales = current.ticketTypes.filter((t) => !kept.has(t.id) && ticketsSold(t) > 0)
  if (removedWithSales.length > 0) {
    errors.ticketTypes = removedWithSales
      .map((t) => `“${t.name}” can’t be removed: ${ticketsSold(t)} sold. To stop selling it, set how many to ${ticketsSold(t)}.`)
      .join(' ')
  }

  if (Object.keys(errors).length > 0) return { ok: false, errors }
  return { ok: true, event: { ...edited, id: current.id, organizerId: current.organizerId, ticketTypes } }
}
