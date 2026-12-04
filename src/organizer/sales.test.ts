// @vitest-environment node
import { describe, expect, it } from 'vitest'
import { InMemoryEventRepository } from '../data/InMemoryEventRepository'
import { InMemoryOrderRepository } from '../data/InMemoryOrderRepository'
import type { Event, Order } from '../data/types'
import { plainOrder } from '../test/orders'
import { seatedEvent } from '../test/seatedEvent'
import { loadEventSales, salesCsv, salesCsvFileName, salesReport, searchOrders } from './sales'

const event: Pick<Event, 'ticketTypes'> = {
  ticketTypes: [
    { id: 'regular', name: 'Regular', priceCents: 19900, available: 40, capacity: 45 },
    { id: 'vip', name: 'VIP', priceCents: 34900, available: 0, capacity: 2 },
  ],
}

// Newest first, as the repository lists them.
const orders: Order[] = [
  plainOrder({
    id: 'TX-CCCC3333',
    buyer: { name: 'Grace Hopper', email: 'grace@navy.example' },
    lines: [{ ticketTypeId: 'regular', name: 'Regular', unitPriceCents: 19900, quantity: 3 }],
    totalCents: 59700,
    createdAt: '2026-12-03T09:00:00.000Z',
  }),
  plainOrder({ id: 'TX-AAAA2222', checkedInAt: '2027-03-18T08:45:00.000Z' }), // Ada: 2 Regular + 1 VIP, €747
  plainOrder({
    id: 'TX-BBBB2222',
    buyer: { name: 'Alan Turing', email: 'alan@example.com' },
    lines: [{ ticketTypeId: 'vip', name: 'VIP', unitPriceCents: 34900, quantity: 1 }],
    totalCents: 34900,
    createdAt: '2026-12-01T09:00:00.000Z',
  }),
]

describe('salesReport', () => {
  it('sums tickets and revenue per ticket type and in total, with what is left', () => {
    const report = salesReport(event, orders)
    expect(report.ticketTypes).toEqual([
      { ticketTypeId: 'regular', name: 'Regular', priceCents: 19900, sold: 5, revenueCents: 99500, left: 40 },
      { ticketTypeId: 'vip', name: 'VIP', priceCents: 34900, sold: 2, revenueCents: 69800, left: 0 },
    ])
    expect(report.totals).toEqual({
      sold: 7,
      revenueCents: 169300,
      discountCents: 0,
      left: 40,
      orders: 3,
      checkedInOrders: 1,
      checkedInTickets: 3,
    })
  })

  it('turns each order into a table row, keeping the order', () => {
    const { orders: rows } = salesReport(event, orders)
    expect(rows.map((r) => r.id)).toEqual(['TX-CCCC3333', 'TX-AAAA2222', 'TX-BBBB2222'])
    expect(rows[1]).toEqual({
      id: 'TX-AAAA2222',
      buyerName: 'Ada Lovelace',
      buyerEmail: 'ada@example.com',
      lines: [
        { ticketTypeId: 'regular', name: 'Regular', quantity: 2 },
        { ticketTypeId: 'vip', name: 'VIP', quantity: 1 },
      ],
      quantity: 3,
      totalCents: 74700,
      discountCode: null,
      createdAt: '2026-12-02T12:00:00.000Z',
      checkedInAt: '2027-03-18T08:45:00.000Z',
    })
    expect(rows[0]!.checkedInAt).toBeNull()
  })

  it('shows every ticket type with zeros before the first sale', () => {
    const report = salesReport(event, [])
    expect(report.ticketTypes.map((t) => [t.name, t.sold, t.revenueCents, t.left])).toEqual([
      ['Regular', 0, 0, 40],
      ['VIP', 0, 0, 0],
    ])
    expect(report.totals).toMatchObject({ sold: 0, revenueCents: 0, left: 40, orders: 0, checkedInOrders: 0 })
  })

  it('keeps sales of a ticket type that is no longer on the event, with nothing left', () => {
    const report = salesReport({ ticketTypes: [event.ticketTypes[0]!] }, orders)
    expect(report.ticketTypes[1]).toEqual({ ticketTypeId: 'vip', name: 'VIP', priceCents: 34900, sold: 2, revenueCents: 69800, left: null })
    expect(report.totals).toMatchObject({ sold: 7, left: 40 })
  })
})

describe('searchOrders', () => {
  const rows = salesReport(event, orders).orders
  const ids = (query: string) => searchOrders(rows, query).map((r) => r.id)

  it('finds orders by part of the buyer name or email, ignoring case and spaces around', () => {
    expect(ids('ada')).toEqual(['TX-AAAA2222'])
    expect(ids('  HOPPER ')).toEqual(['TX-CCCC3333'])
    expect(ids('@example.com')).toEqual(['TX-AAAA2222', 'TX-BBBB2222'])
    expect(ids('navy')).toEqual(['TX-CCCC3333'])
  })

  it('returns every order for an empty search and none when nothing matches', () => {
    expect(ids('')).toHaveLength(3)
    expect(ids('   ')).toHaveLength(3)
    expect(ids('nobody')).toEqual([])
  })
})

describe('salesCsv', () => {
  const where = { currency: 'GBP', timeZone: 'Europe/London' }

  it('has a header and one row per order, times in the venue time zone', () => {
    const csv = salesCsv(salesReport(event, orders).orders, where)
    expect(csv.startsWith('﻿')).toBe(true)
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Order number,Buyer name,Email,Ticket types,Quantity,Total (GBP),Discount code,Bought at (Europe/London),Checked in,Checked in at (Europe/London)',
      'TX-CCCC3333,Grace Hopper,grace@navy.example,3 × Regular,3,597.00,,2026-12-03 09:00,No,',
      'TX-AAAA2222,Ada Lovelace,ada@example.com,"2 × Regular, 1 × VIP",3,747.00,,2026-12-02 12:00,Yes,2027-03-18 08:45',
      'TX-BBBB2222,Alan Turing,alan@example.com,1 × VIP,1,349.00,,2026-12-01 09:00,No,',
      '',
    ])
  })

  it('quotes commas, quotes and line breaks, and defuses spreadsheet formulas', () => {
    const rows = salesReport(event, [
      plainOrder({ buyer: { name: 'Lovelace, "Ada"\nCountess', email: '=HYPERLINK("http://evil.example")' } }),
      plainOrder({ id: 'TX-AAAA3333', buyer: { name: '@SUM(A1)', email: '+1@example.com' } }),
    ]).orders
    const lines = salesCsv(rows, where).slice(1).split('\r\n')
    expect(lines[1]).toBe(
      'TX-AAAA2222,"Lovelace, ""Ada""\nCountess","\'=HYPERLINK(""http://evil.example"")","2 × Regular, 1 × VIP",3,747.00,,2026-12-02 12:00,No,',
    )
    expect(lines[2]).toMatch(/^TX-AAAA3333,'@SUM\(A1\),'\+1@example\.com,/)
  })

  it('has only the header when there are no orders', () => {
    expect(salesCsv([], where).split('\r\n')).toHaveLength(2)
  })

  it('names the file after the event', () => {
    expect(salesCsvFileName('jazz-night-a1b2c3')).toBe('jazz-night-a1b2c3-orders.csv')
    expect(salesCsvFileName('"; x')).toBe('x-orders.csv')
  })
})

describe('loadEventSales', () => {
  async function repos() {
    const events = new InMemoryEventRepository([
      { ...seatedEvent(), organizerId: 'org-1' },
      { ...seatedEvent(), id: 'sample', organizerId: undefined },
    ])
    const orderRepo = new InMemoryOrderRepository()
    await orderRepo.createOrder(plainOrder({ id: 'TX-AAAA2222', event: { ...plainOrder().event, id: 'recital' } }))
    await orderRepo.createOrder(plainOrder({ id: 'TX-BBBB2222' })) // another event
    return { events, orders: orderRepo }
  }

  it("gives the event's organizer the event and its orders only", async () => {
    const sales = await loadEventSales(await repos(), 'recital', 'org-1')
    expect(sales?.event.id).toBe('recital')
    expect(sales?.report.orders.map((o) => o.id)).toEqual(['TX-AAAA2222'])
  })

  it("gives nothing for another organizer's event, an event without organizer or a missing one", async () => {
    expect(await loadEventSales(await repos(), 'recital', 'org-2')).toBeNull()
    expect(await loadEventSales(await repos(), 'sample', 'org-1')).toBeNull()
    expect(await loadEventSales(await repos(), 'nope', 'org-1')).toBeNull()
  })
})
