import { describe, expect, it } from 'vitest'
import { sampleEvents } from '../data/sampleEvents'
import type { Event } from '../data/types'
import { applyEventEdit, eventToFormValues, parsePriceCents, readEventForm, validateEventForm } from './eventForm'

const now = new Date('2026-12-01T12:00:00Z')

const body = {
  name: ' Rooftop Cinema ',
  description: 'Films under the stars.',
  startsAt: '2027-06-20T21:30',
  timeZone: 'Europe/Berlin',
  venueName: 'Skyline Terrace',
  venueCity: 'Berlin',
  venueAddress: 'Alexanderplatz 1',
  currency: 'eur',
  ticketId: ['', ''],
  ticketName: ['Standard', 'Blanket & popcorn'],
  ticketPrice: ['12', '18.5'],
  ticketQuantity: ['200', '40'],
}

/** A sample event as an organizer's event: every ticket type has a capacity, `sold` of each already sold. */
function organizerEvent(index: number, sold: Record<string, number> = {}): Event {
  const event = structuredClone(sampleEvents[index]!)
  return {
    ...event,
    organizerId: 'o',
    ticketTypes: event.ticketTypes.map((t) => ({ ...t, capacity: t.available + (sold[t.id] ?? 0) })),
  }
}

describe('readEventForm', () => {
  it('trims fields and collects ticket rows, skipping blank ones', () => {
    const values = readEventForm({ ...body, ticketId: ['', '', ''], ticketName: ['A', '', ''], ticketPrice: ['1', '', ''], ticketQuantity: ['5', '', ''] })
    expect(values.name).toBe('Rooftop Cinema')
    expect(values.currency).toBe('EUR')
    expect(values.ticketTypes).toEqual([{ id: '', name: 'A', price: '1', quantity: '5' }])
  })

  it('accepts a single ticket row sent as plain strings', () => {
    const values = readEventForm({ ...body, ticketId: '', ticketName: 'Only', ticketPrice: '5', ticketQuantity: '10' })
    expect(values.ticketTypes).toEqual([{ id: '', name: 'Only', price: '5', quantity: '10' }])
  })
})

describe('parsePriceCents', () => {
  it('parses amounts with up to two decimals', () => {
    expect(parsePriceCents('25')).toBe(2500)
    expect(parsePriceCents('25.5')).toBe(2550)
    expect(parsePriceCents('25,05')).toBe(2505)
    expect(parsePriceCents('0')).toBe(0)
    expect(parsePriceCents('-1')).toBeNull()
    expect(parsePriceCents('1.234')).toBeNull()
    expect(parsePriceCents('abc')).toBeNull()
  })
})

describe('validateEventForm', () => {
  it('builds an event owned by the organizer with the venue’s offset', () => {
    const result = validateEventForm(readEventForm(body), { id: 'rooftop-cinema-abc', organizerId: 'org-1', now })
    expect(result).toEqual({
      ok: true,
      event: {
        id: 'rooftop-cinema-abc',
        name: 'Rooftop Cinema',
        description: 'Films under the stars.',
        startsAt: '2027-06-20T21:30:00+02:00',
        timeZone: 'Europe/Berlin',
        venue: { name: 'Skyline Terrace', city: 'Berlin', address: 'Alexanderplatz 1' },
        currency: 'EUR',
        ticketTypes: [
          { id: 'standard', name: 'Standard', priceCents: 1200, available: 200, capacity: 200 },
          { id: 'blanket-popcorn', name: 'Blanket & popcorn', priceCents: 1850, available: 40, capacity: 40 },
        ],
        organizerId: 'org-1',
      },
    })
  })

  it('reports every problem by field', () => {
    const result = validateEventForm(
      readEventForm({ ticketName: ['', 'VIP'], ticketPrice: ['10', 'free'], ticketQuantity: ['5', 'lots'], currency: 'XYZ', timeZone: 'Nowhere' }),
      { id: 'x', organizerId: 'o', now },
    )
    expect(result.ok).toBe(false)
    expect(!result.ok && Object.keys(result.errors).sort()).toEqual(
      [
        'currency',
        'description',
        'name',
        'startsAt',
        'ticketTypes.0.name',
        'ticketTypes.1.price',
        'ticketTypes.1.quantity',
        'timeZone',
        'venueAddress',
        'venueCity',
        'venueName',
      ].sort(),
    )
  })

  it('requires a ticket type and a future start time', () => {
    const result = validateEventForm(readEventForm({ ...body, startsAt: '2026-11-01T20:00', ticketName: [], ticketPrice: [], ticketQuantity: [] }), {
      id: 'x',
      organizerId: 'o',
      now,
    })
    expect(!result.ok && result.errors).toMatchObject({
      startsAt: 'The start time must be in the future.',
      ticketTypes: 'Add at least one ticket type.',
    })
  })

  it('keeps existing ticket ids, never reuses a removed or forged one, and de-duplicates new ones', () => {
    const existing = organizerEvent(1) // early-bird, regular, student, vip
    const values = eventToFormValues(existing)
    values.ticketTypes = [
      { id: 'regular', name: 'Regular (renamed)', price: '199', quantity: '1' },
      { id: 'someone-elses-id', name: 'Student', price: '79', quantity: '1' },
      { id: '', name: 'Early bird', price: '100', quantity: '1' },
      { id: '', name: 'Group', price: '50', quantity: '1' },
      { id: '', name: 'Group', price: '45', quantity: '1' },
    ]
    const result = validateEventForm(values, { id: existing.id, organizerId: 'o', existing, now })
    expect(result.ok && result.event.ticketTypes.map((t) => t.id)).toEqual(['regular', 'student-2', 'early-bird-2', 'group', 'group-2'])
  })

  it('allows keeping a start time that is already in the past when editing', () => {
    const existing = organizerEvent(0)
    const later = new Date(Date.parse(existing.startsAt) + 86_400_000)
    expect(validateEventForm(eventToFormValues(existing), { id: existing.id, organizerId: 'o', existing, now: later }).ok).toBe(true)
  })

  it('round-trips an existing event unchanged', () => {
    const existing = organizerEvent(1, { regular: 30, vip: 2 })
    const edited = validateEventForm(eventToFormValues(existing), { id: existing.id, organizerId: 'o', existing, now })
    expect(edited.ok && applyEventEdit(existing, edited.event)).toEqual({ ok: true, event: existing })
  })
})

describe('applyEventEdit', () => {
  function edit(current: Event, change: (values: ReturnType<typeof eventToFormValues>) => void) {
    const values = eventToFormValues(current)
    change(values)
    const validated = validateEventForm(values, { id: current.id, organizerId: 'o', existing: current, now })
    if (!validated.ok) throw new Error(JSON.stringify(validated.errors))
    return applyEventEdit(current, validated.event)
  }

  it('shows the total for sale in the form and keeps sold tickets when the total changes', () => {
    const current = organizerEvent(2, { lawn: 100 }) // lawn: 400 left of 500
    expect(eventToFormValues(current).ticketTypes[0]).toMatchObject({ id: 'lawn', quantity: '500' })

    const result = edit(current, (v) => {
      v.ticketTypes[0]!.quantity = '600'
      v.ticketTypes[0]!.price = '15'
    })
    expect(result.ok && result.event.ticketTypes[0]).toEqual({ id: 'lawn', name: 'Lawn', priceCents: 1500, capacity: 600, available: 500 })
  })

  it('uses the counts stored at save time, so sales made while the form was open are kept', () => {
    const whenOpened = organizerEvent(2, { lawn: 100 })
    const values = eventToFormValues(whenOpened)
    values.ticketTypes[0]!.quantity = '450'
    const validated = validateEventForm(values, { id: whenOpened.id, organizerId: 'o', existing: whenOpened, now })
    const atSave = structuredClone(whenOpened)
    atSave.ticketTypes[0]!.available -= 20 // 20 more sold meanwhile: 120 sold
    const result = validated.ok && applyEventEdit(atSave, validated.event)
    expect(result && result.ok && result.event.ticketTypes[0]).toMatchObject({ capacity: 450, available: 330 })
  })

  it('refuses a total below what was sold', () => {
    const result = edit(organizerEvent(2, { deckchair: 25 }), (v) => {
      v.ticketTypes[1]!.quantity = '10'
    })
    expect(result).toEqual({ ok: false, errors: { 'ticketTypes.1.quantity': '25 already sold, so enter at least 25.' } })
  })

  it('refuses to remove a ticket type with sales, but removes unsold ones', () => {
    const current = organizerEvent(2, { deckchair: 3 })
    expect(edit(current, (v) => v.ticketTypes.splice(1, 1))).toMatchObject({
      ok: false,
      errors: { ticketTypes: expect.stringContaining('“Deckchair” can’t be removed: 3 sold') },
    })
    const result = edit(current, (v) => v.ticketTypes.splice(0, 1))
    expect(result.ok && result.event.ticketTypes.map((t) => t.id)).toEqual(['deckchair'])
  })

  it('starts new ticket types with everything available', () => {
    const result = edit(organizerEvent(3, { runner: 10 }), (v) => {
      v.ticketTypes.push({ id: '', name: 'Kids run', price: '20', quantity: '300' })
    })
    expect(result.ok && result.event.ticketTypes[1]).toEqual({ id: 'kids-run', name: 'Kids run', priceCents: 2000, capacity: 300, available: 300 })
  })
})
