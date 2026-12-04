import { describe, expect, it } from 'vitest'
import { plainOrder } from '../test/orders'
import { salesCsv, salesReport } from './sales'

const event = {
  ticketTypes: [
    { id: 'regular', name: 'Regular', priceCents: 19900, available: 40 },
    { id: 'vip', name: 'VIP', priceCents: 34900, available: 0 },
  ],
}
const discounted = plainOrder({
  id: 'TX-DISC2222',
  discount: { code: 'EARLY20', percentOff: 20, amountCents: 14940 },
  totalCents: 59760,
})
const orders = [discounted, plainOrder({ id: 'TX-FULL2222' })]

describe('sales with discount codes', () => {
  it('counts ticket types at their prices, and revenue as what buyers paid', () => {
    const report = salesReport(event, orders)
    expect(report.ticketTypes.map((t) => t.revenueCents)).toEqual([79600, 69800])
    expect(report.totals).toMatchObject({ revenueCents: 59760 + 74700, discountCents: 14940 })
    expect(report.orders.map((o) => o.discountCode)).toEqual(['EARLY20', null])
  })

  it('names the code used in the orders CSV', () => {
    const lines = salesCsv(salesReport(event, orders).orders, { currency: 'GBP', timeZone: 'Europe/London' }).split('\r\n')
    expect(lines[1]).toContain(',3,597.60,EARLY20,2026-12-02 12:00,')
    expect(lines[2]).toContain(',3,747.00,,2026-12-02 12:00,')
  })
})
