import { describe, expect, it } from 'vitest'
import { sampleEvents } from '../data/sampleEvents'
import { seatedEvent } from '../test/seatedEvent'
import { freeSeatCounts, indexSeats, isSeated, listSeats, seatLabel, seatOrderLines, validateSeatMap } from './seats'

describe('isSeated', () => {
  it('is true only for venues with a seat map that has sections', () => {
    const event = seatedEvent()
    expect(isSeated(event)).toBe(true)
    expect(isSeated({ venue: { ...event.venue, seatMap: undefined } })).toBe(false)
    expect(isSeated({ venue: { ...event.venue, seatMap: { sections: [] } } })).toBe(false)
  })
})

describe('listSeats and seatLabel', () => {
  it('lists seats section by section, row by row, with readable labels', () => {
    const seats = listSeats(seatedEvent().venue.seatMap)
    expect(seats.map((s) => s.seat.id)).toEqual([
      'stalls-A-1',
      'stalls-A-2',
      'stalls-A-3',
      'stalls-B-1',
      'stalls-B-2',
      'stalls-B-3',
      'balcony-A-1',
      'balcony-A-2',
    ])
    expect(seatLabel(seats[4]!)).toBe('Stalls, row B, seat 2')
    expect(listSeats(undefined)).toEqual([])
  })

  it('finds seats by id', () => {
    const seats = indexSeats(seatedEvent().venue.seatMap)
    expect(seats.get('balcony-A-2')?.section.name).toBe('Balcony')
    expect(seats.get('nope')).toBeUndefined()
  })
})

describe('freeSeatCounts', () => {
  it('counts the seats of each type that are not taken', () => {
    const event = seatedEvent()
    expect(freeSeatCounts(event.ticketTypes, event.venue.seatMap, event.takenSeatIds)).toEqual({ vip: 2, regular: 5 })
    expect(freeSeatCounts([...event.ticketTypes, { id: 'unused' }], event.venue.seatMap)).toEqual({
      vip: 3,
      regular: 5,
      unused: 0,
    })
  })
})

describe('seatOrderLines', () => {
  it('groups seats by ticket type, in type order and map order, with prices from the type', () => {
    const lines = seatOrderLines(seatedEvent(), ['balcony-A-1', 'stalls-A-3', 'stalls-B-1', 'nope'])
    expect(lines).toEqual([
      {
        ticketTypeId: 'vip',
        name: 'VIP',
        unitPriceCents: 8000,
        quantity: 1,
        seats: [{ id: 'stalls-A-3', label: 'Stalls, row A, seat 3' }],
      },
      {
        ticketTypeId: 'regular',
        name: 'Regular',
        unitPriceCents: 3000,
        quantity: 2,
        seats: [
          { id: 'stalls-B-1', label: 'Stalls, row B, seat 1' },
          { id: 'balcony-A-1', label: 'Balcony, row A, seat 1' },
        ],
      },
    ])
  })
})

describe('validateSeatMap', () => {
  it.each(sampleEvents.map((e) => [e.id, e] as const))('accepts the sample event %s', (_, event) => {
    expect(validateSeatMap(event)).toEqual([])
  })

  it('has exactly one sample event with seats', () => {
    expect(sampleEvents.filter(isSeated).map((e) => e.id)).toEqual(['winter-chamber-concert'])
  })

  it('reports duplicate ids, unknown types and taken seats, and wrong counts', () => {
    const event = seatedEvent()
    const rowB = event.venue.seatMap!.sections[0]!.rows[1]!
    rowB.seats[0]!.id = 'stalls-A-1'
    rowB.seats[1]!.ticketTypeId = 'ghost'
    event.takenSeatIds = ['stalls-A-2', 'nowhere']
    expect(validateSeatMap(event)).toEqual([
      'Seat id "stalls-A-1" is used more than once.',
      'Stalls, row B, seat 2 has an unknown ticket type "ghost".',
      'Taken seat "nowhere" is not on the seat map.',
      'Ticket type "regular" has available 5, but 4 free seats.',
    ])
  })
})
