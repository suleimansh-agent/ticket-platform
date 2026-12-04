// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { InMemoryEventRepository } from '../data/InMemoryEventRepository'
import { InMemoryOrderRepository } from '../data/InMemoryOrderRepository'
import { plainOrder, seatedOrder } from '../test/orders'
import { seatedEvent } from '../test/seatedEvent'
import { attendees, attendeesCsv, attendeesCsvFileName, loadEventAttendees } from './attendees'

describe('attendees', () => {
  it('gives one row per ticket, with the seat when there is one and the order check-in on every ticket', () => {
    const rows = attendees([
      plainOrder({ checkedInAt: '2027-03-18T08:45:00.000Z' }), // 2 Regular + 1 VIP
      seatedOrder({ id: 'TX-SEAT3333', buyer: { name: 'Alan Turing', email: 'alan@example.com' } }),
    ])
    expect(rows.map((r) => [r.orderId, r.buyerName, r.ticketType, r.seat, r.checkedIn])).toEqual([
      ['TX-AAAA2222', 'Ada Lovelace', 'Regular', null, true],
      ['TX-AAAA2222', 'Ada Lovelace', 'Regular', null, true],
      ['TX-AAAA2222', 'Ada Lovelace', 'VIP', null, true],
      ['TX-SEAT3333', 'Alan Turing', 'VIP', 'Stalls, row A, seat 1', false],
      ['TX-SEAT3333', 'Alan Turing', 'VIP', 'Stalls, row A, seat 2', false],
    ])
    expect(rows[0]).toMatchObject({ buyerEmail: 'ada@example.com', orderedAt: '2026-12-02T12:00:00.000Z' })
  })
})

describe('attendeesCsv', () => {
  it('has a header and one row per ticket, order dates in the venue time zone', () => {
    const csv = attendeesCsv(attendees([plainOrder({ checkedInAt: '2027-03-18T08:45:00.000Z' })]), { timeZone: 'Europe/Vienna', seated: false })
    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Buyer name,Email,Ticket type,Order date (Europe/Vienna),Checked in,Order number',
      'Ada Lovelace,ada@example.com,Regular,2026-12-02 13:00,Yes,TX-AAAA2222',
      'Ada Lovelace,ada@example.com,Regular,2026-12-02 13:00,Yes,TX-AAAA2222',
      'Ada Lovelace,ada@example.com,VIP,2026-12-02 13:00,Yes,TX-AAAA2222',
      '',
    ])
  })

  it('adds a Seat column for a seated event', () => {
    const lines = attendeesCsv(attendees([seatedOrder()]), { timeZone: 'Europe/Vienna', seated: true }).slice(1).split('\r\n')
    expect(lines.slice(0, 2)).toEqual([
      'Buyer name,Email,Ticket type,Seat,Order date (Europe/Vienna),Checked in,Order number',
      'Ada Lovelace,ada@example.com,VIP,"Stalls, row A, seat 1",2026-12-03 13:00,No,TX-SEAT2222',
    ])
  })

  it('quotes and defuses spreadsheet formulas in what buyers typed', () => {
    const rows = attendees([plainOrder({ buyer: { name: '=HYPERLINK("http://evil.example")', email: 'a,b@example.com' } })])
    expect(attendeesCsv(rows, { timeZone: 'UTC', seated: false }).split('\r\n')[1]).toBe(
      `"'=HYPERLINK(""http://evil.example"")","a,b@example.com",Regular,2026-12-02 12:00,No,TX-AAAA2222`,
    )
  })

  it('names the file after the event', () => {
    expect(attendeesCsvFileName('jazz-night')).toBe('jazz-night-attendees.csv')
    expect(attendeesCsvFileName('"; x')).toBe('x-attendees.csv')
  })
})

describe('loadEventAttendees', () => {
  async function repos() {
    const events = new InMemoryEventRepository([
      { ...seatedEvent(), organizerId: 'org-1' },
      { ...seatedEvent(), id: 'sample', organizerId: undefined },
    ])
    const orders = new InMemoryOrderRepository()
    const recital = { ...plainOrder().event, id: 'recital' }
    await orders.createOrder(plainOrder({ id: 'TX-AAAA2222', event: recital }))
    await orders.createOrder(plainOrder({ id: 'TX-BBBB2222', event: recital, buyer: { name: 'Alan Turing', email: 'alan@example.com' } }))
    await orders.createOrder(plainOrder({ id: 'TX-CCCC2222' })) // another event
    return { events, orders }
  }

  it("gives the event's organizer every ticket of the event's orders, or of those matching the search", async () => {
    const all = await loadEventAttendees(await repos(), 'recital', 'org-1')
    expect(all?.event.id).toBe('recital')
    expect(all?.attendees).toHaveLength(6)
    const found = await loadEventAttendees(await repos(), 'recital', 'org-1', ' TURING ')
    expect(found?.attendees.map((a) => a.orderId)).toEqual(['TX-BBBB2222', 'TX-BBBB2222', 'TX-BBBB2222'])
  })

  it("gives nothing for another organizer's event, an event without organizer or a missing one", async () => {
    expect(await loadEventAttendees(await repos(), 'recital', 'org-2')).toBeNull()
    expect(await loadEventAttendees(await repos(), 'sample', 'org-1')).toBeNull()
    expect(await loadEventAttendees(await repos(), 'nope', 'org-1')).toBeNull()
  })
})
