import { describe, expect, it } from 'vitest'
import { sampleEvents } from '../data/sampleEvents'
import { listSeats } from '../lib/seats'
import { buildSeatMap, describeSeats, parseRowLabels, readSeatBlocks, seatMapToBlocks } from './seatMapForm'

const types = [
  { id: 'vip', name: 'VIP' },
  { id: 'standard', name: 'Standard' },
]

describe('parseRowLabels', () => {
  it('reads letter and number ranges, lists and mixes of both', () => {
    expect(parseRowLabels('A-C')).toEqual(['A', 'B', 'C'])
    expect(parseRowLabels('a – c')).toEqual(['a', 'b', 'c'])
    expect(parseRowLabels('8-11')).toEqual(['8', '9', '10', '11'])
    expect(parseRowLabels('A, B, AA')).toEqual(['A', 'B', 'AA'])
    expect(parseRowLabels('A-B, D')).toEqual(['A', 'B', 'D'])
    expect(parseRowLabels('7')).toEqual(['7'])
  })

  it('refuses what it does not understand', () => {
    for (const text of ['', 'C-A', 'A-c', 'AA-AC', 'A-5', '5-1', 'A,,B', 'row A', 'ABCDE', '1-500']) {
      expect(parseRowLabels(text), text).toBeNull()
    }
  })
})

describe('readSeatBlocks', () => {
  it('collects blocks from repeated fields, skipping blank ones', () => {
    expect(
      readSeatBlocks({
        seatSection: ['Stalls', ' ', 'Balcony'],
        seatRows: ['A-B', '', 'A'],
        seatCount: ['10', '', '8'],
        seatTicketType: ['VIP', '', 'standard'],
      }),
    ).toEqual([
      { section: 'Stalls', rows: 'A-B', seats: '10', ticketType: 'VIP' },
      { section: 'Balcony', rows: 'A', seats: '8', ticketType: 'standard' },
    ])
    expect(readSeatBlocks({ seatSection: 'Hall', seatRows: '1', seatCount: '3', seatTicketType: 'VIP' })).toHaveLength(1)
  })
})

describe('buildSeatMap', () => {
  it('builds sections, rows and numbered seats, matching ticket types by name', () => {
    const result = buildSeatMap(
      [
        { section: 'Stalls', rows: 'A', seats: '2', ticketType: 'vip' },
        { section: 'Balcony', rows: '1-2', seats: '1', ticketType: 'Standard' },
        { section: 'Stalls', rows: 'B', seats: '1', ticketType: 'Standard' },
      ],
      types,
    )
    expect(result).toEqual({
      ok: true,
      seatMap: {
        sections: [
          {
            id: 'stalls',
            name: 'Stalls',
            rows: [
              {
                label: 'A',
                seats: [
                  { id: 'stalls-A-1', number: '1', ticketTypeId: 'vip' },
                  { id: 'stalls-A-2', number: '2', ticketTypeId: 'vip' },
                ],
              },
              { label: 'B', seats: [{ id: 'stalls-B-1', number: '1', ticketTypeId: 'standard' }] },
            ],
          },
          {
            id: 'balcony',
            name: 'Balcony',
            rows: [
              { label: '1', seats: [{ id: 'balcony-1-1', number: '1', ticketTypeId: 'standard' }] },
              { label: '2', seats: [{ id: 'balcony-2-1', number: '1', ticketTypeId: 'standard' }] },
            ],
          },
        ],
      },
    })
  })

  it('reports every problem by block and field', () => {
    const result = buildSeatMap(
      [
        { section: '', rows: 'Z-A', seats: '0', ticketType: 'Gold' },
        { section: 'Stalls', rows: 'A-B', seats: '101', ticketType: '' },
      ],
      types,
    )
    expect(result).toEqual({
      ok: false,
      errors: {
        'seatBlocks.0.section': 'Enter a section, e.g. Stalls.',
        'seatBlocks.0.rows': 'Enter rows like A-C, 1-5 or A, B, D.',
        'seatBlocks.0.seats': 'Enter 1 to 100.',
        'seatBlocks.0.ticketType': 'No ticket type is called “Gold”.',
        'seatBlocks.1.seats': 'Enter 1 to 100.',
        'seatBlocks.1.ticketType': 'Enter one of the ticket types below.',
      },
    })
  })

  it('refuses a row listed twice, no blocks, and too many seats', () => {
    expect(
      buildSeatMap(
        [
          { section: 'Stalls', rows: 'A-C', seats: '5', ticketType: 'VIP' },
          { section: 'stalls', rows: 'c', seats: '5', ticketType: 'VIP' },
        ],
        types,
      ),
    ).toEqual({ ok: false, errors: { 'seatBlocks.1.rows': 'Row c of Stalls is already in another block.' } })
    expect(buildSeatMap([], types)).toEqual({ ok: false, errors: { seatBlocks: 'Add at least one block of seats.' } })
    const huge = Array.from({ length: 31 }, (_, i) => ({ section: `S${i}`, rows: '1-1', seats: '100', ticketType: 'VIP' }))
    expect(buildSeatMap(huge, types)).toEqual({
      ok: false,
      errors: { seatBlocks: 'A venue can have at most 3000 seats; this has 3100.' },
    })
  })
})

describe('seatMapToBlocks', () => {
  it('describes the sample seat map with as few blocks as it takes, and builds the same map back', () => {
    const event = sampleEvents.find((e) => e.venue.seatMap)!
    const blocks = seatMapToBlocks(event.venue.seatMap!, event.ticketTypes)
    expect(blocks).toEqual([
      { section: 'Stalls', rows: 'A-B', seats: '10', ticketType: 'VIP' },
      { section: 'Stalls', rows: 'C-F', seats: '12', ticketType: 'Standard' },
      { section: 'Balcony', rows: 'A-C', seats: '14', ticketType: 'Balcony' },
    ])
    expect(buildSeatMap(blocks, event.ticketTypes)).toEqual({ ok: true, seatMap: event.venue.seatMap })
  })

  it('keeps rows that do not follow each other in separate blocks', () => {
    const built = buildSeatMap([{ section: 'Hall', rows: 'A, C', seats: '2', ticketType: 'VIP' }], types)
    expect(built.ok && seatMapToBlocks(built.seatMap, types)).toEqual([
      { section: 'Hall', rows: 'A', seats: '2', ticketType: 'VIP' },
      { section: 'Hall', rows: 'C', seats: '2', ticketType: 'VIP' },
    ])
  })
})

describe('describeSeats', () => {
  it('names the first seats and counts the rest', () => {
    const seatMap = sampleEvents.find((e) => e.venue.seatMap)!.venue.seatMap!
    const ids = listSeats(seatMap).slice(0, 7).map((p) => p.seat.id)
    expect(describeSeats(seatMap, ids.slice(0, 2))).toBe('Stalls, row A, seat 1; Stalls, row A, seat 2')
    expect(describeSeats(seatMap, ids)).toMatch(/seat 5 and 2 more$/)
  })
})
