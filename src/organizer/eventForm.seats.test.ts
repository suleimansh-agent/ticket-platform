import { describe, expect, it } from 'vitest'
import { sampleEvents } from '../data/sampleEvents'
import type { Event } from '../data/types'
import { validateSeatMap } from '../lib/seats'
import { applyEventEdit, eventToFormValues, readEventForm, validateEventForm, type EventFormValues } from './eventForm'

const now = new Date('2026-12-01T12:00:00Z')

const body = {
  name: 'Quartet Night',
  description: 'Strings.',
  startsAt: '2027-02-20T19:30',
  timeZone: 'Europe/Vienna',
  venueName: 'Small Hall',
  venueCity: 'Vienna',
  venueAddress: 'Street 2',
  currency: 'EUR',
  ticketId: ['', ''],
  ticketName: ['Front', 'Back'],
  ticketPrice: ['50', '30'],
  ticketQuantity: ['', ''],
  seated: 'on',
  seatSection: ['Hall', 'Hall'],
  seatRows: ['A', 'B-C'],
  seatCount: ['4', '5'],
  seatTicketType: ['front', 'Back'],
}

const create = (values: EventFormValues) => validateEventForm(values, { id: 'quartet', organizerId: 'o', now })

/** The sample seated event as an organizer's event. */
function seatedOrganizerEvent(): Event {
  return { ...structuredClone(sampleEvents.find((e) => e.venue.seatMap)!), organizerId: 'o' }
}

function edit(current: Event, change: (values: EventFormValues) => void) {
  const values = eventToFormValues(current)
  change(values)
  const validated = validateEventForm(values, { id: current.id, organizerId: 'o', existing: current, now })
  if (!validated.ok) return validated
  return applyEventEdit(current, validated.event)
}

describe('the event form with a seat map', () => {
  it('reads the checkbox and the seat blocks', () => {
    const values = readEventForm(body)
    expect(values.seated).toBe(true)
    expect(values.seatBlocks).toHaveLength(2)
    expect(readEventForm({ ...body, seated: undefined }).seated).toBe(false)
  })

  it('builds the seat map and takes how many are for sale from the seats', () => {
    const result = create(readEventForm(body))
    if (!result.ok) throw new Error(JSON.stringify(result.errors))
    const { event } = result
    expect(event.venue.seatMap?.sections.map((s) => s.rows.map((r) => `${r.label}:${r.seats.length}`))).toEqual([
      ['A:4', 'B:5', 'C:5'],
    ])
    expect(event.ticketTypes).toEqual([
      { id: 'front', name: 'Front', priceCents: 5000, available: 4, capacity: 4 },
      { id: 'back', name: 'Back', priceCents: 3000, available: 10, capacity: 10 },
    ])
    expect(validateSeatMap(event)).toEqual([])
  })

  it('without the checkbox, ignores the blocks and asks for quantities', () => {
    const result = create(readEventForm({ ...body, seated: undefined }))
    expect(result.ok).toBe(false)
    expect(!result.ok && result.errors['ticketTypes.0.quantity']).toMatch(/how many/)
  })

  it('reports seat block problems and ticket types without seats', () => {
    const result = create(readEventForm({ ...body, seatTicketType: ['Front', 'Gold'] }))
    expect(result).toEqual({
      ok: false,
      errors: { 'seatBlocks.1.ticketType': 'No ticket type is called “Gold”.' },
    })
    const unused = create(readEventForm({ ...body, seatTicketType: ['Front', 'Front'] }))
    expect(unused).toEqual({
      ok: false,
      errors: { 'ticketTypes.1.name': 'No seats have this ticket type. Give it seats below or remove it.' },
    })
  })
})

describe('editing a seated event', () => {
  it('round-trips the event unchanged, sold seats included', () => {
    const current = seatedOrganizerEvent()
    expect(edit(current, () => {})).toEqual({ ok: true, event: current })
  })

  it('keeps sold seats and recounts what is left when seats are added', () => {
    const current = seatedOrganizerEvent()
    const result = edit(current, (v) => {
      v.seatBlocks[1]!.rows = 'C-G' // one more Standard row of 12
    })
    if (!result.ok) throw new Error(JSON.stringify(result.errors))
    expect(result.event.takenSeatIds).toEqual(current.takenSeatIds)
    const standard = result.event.ticketTypes.find((t) => t.id === 'standard')!
    expect(standard).toMatchObject({ capacity: 60, available: 57 })
    expect(validateSeatMap(result.event)).toEqual([])
  })

  it('refuses to remove sold seats', () => {
    const result = edit(seatedOrganizerEvent(), (v) => {
      v.seatBlocks[0]!.seats = '4' // stalls A-5 and A-6 are sold
    })
    expect(result).toEqual({
      ok: false,
      errors: { seatBlocks: 'Sold seats can’t be removed: Stalls, row A, seat 5; Stalls, row A, seat 6.' },
    })
  })

  it('keeps the seat map once seats are sold, but can drop it before', () => {
    expect(edit(seatedOrganizerEvent(), (v) => void (v.seated = false))).toEqual({
      ok: false,
      errors: { seated: '6 seats are already sold, so the event keeps its seat map.' },
    })
    const unsold = { ...seatedOrganizerEvent(), takenSeatIds: [] }
    const result = edit(unsold, (v) => {
      v.seated = false
      for (const t of v.ticketTypes) t.quantity = '50'
    })
    expect(result.ok && result.event.venue.seatMap).toBeUndefined()
    expect(result.ok && result.event.ticketTypes.map((t) => t.available)).toEqual([50, 50, 50])
  })

  it('gives an event a seat map only while nothing is sold', () => {
    const fresh: Event = {
      ...structuredClone(sampleEvents[0]!),
      organizerId: 'o',
      ticketTypes: [{ id: 'standard', name: 'Standard', priceCents: 2500, available: 80, capacity: 80 }],
    }
    const addMap = (v: EventFormValues) => {
      v.seated = true
      v.seatBlocks = [{ section: 'Cellar', rows: 'A-D', seats: '10', ticketType: 'Standard' }]
    }
    const result = edit(fresh, addMap)
    expect(result.ok && result.event.ticketTypes).toEqual([
      { id: 'standard', name: 'Standard', priceCents: 2500, available: 40, capacity: 40 },
    ])
    const sold = { ...fresh, ticketTypes: [{ ...fresh.ticketTypes[0]!, available: 78 }] }
    expect(edit(sold, addMap)).toEqual({
      ok: false,
      errors: { seated: 'Tickets were already sold without seats, so this event can’t get a seat map.' },
    })
  })
})
