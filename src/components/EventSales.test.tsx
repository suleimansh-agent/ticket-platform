import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { salesReport } from '../organizer/sales'
import { plainOrder } from '../test/orders'
import { EventSales } from './EventSales'

const event = {
  id: 'gig-a1b2c3',
  name: 'Gig',
  startsAt: '2027-03-18T19:00:00+00:00',
  timeZone: 'Europe/London',
  venueName: 'Riverside Hall',
  currency: 'GBP',
}
const ticketTypes = [
  { id: 'regular', name: 'Regular', priceCents: 19900, available: 40 },
  { id: 'vip', name: 'VIP', priceCents: 34900, available: 9 },
]
const report = salesReport({ ticketTypes }, [
  plainOrder({
    id: 'TX-BBBB2222',
    buyer: { name: 'Alan Turing', email: 'alan@bletchley.example' },
    lines: [{ ticketTypeId: 'vip', name: 'VIP', unitPriceCents: 34900, quantity: 1 }],
    totalCents: 34900,
    createdAt: '2026-12-03T09:30:00.000Z',
  }),
  plainOrder({ checkedInAt: '2027-03-18T18:42:00.000Z' }), // Ada: 2 Regular + 1 VIP
])

const cells = (row: HTMLElement) => [...row.querySelectorAll('th, td')].map((c) => c.textContent)

function stat(label: string) {
  return screen.getByText(label, { selector: 'dt' }).parentElement!
}

describe('EventSales', () => {
  it('shows tickets sold, revenue, tickets left and check-ins', () => {
    render(<EventSales event={event} report={report} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Sales: Gig' })).toBeInTheDocument()
    expect(stat('Tickets sold')).toHaveTextContent('4of 53 for sale')
    expect(stat('Revenue')).toHaveTextContent('£1,096.00from 2 orders')
    expect(stat('Tickets left')).toHaveTextContent('49still for sale')
    expect(stat('Checked in')).toHaveTextContent('1 of 2 orders3 tickets let in')
  })

  it('shows sold, revenue and left per ticket type, with the totals', () => {
    render(<EventSales event={event} report={report} />)
    const table = within(screen.getByRole('region', { name: 'Sales by ticket type' })).getByRole('table')
    const rows = within(table)
      .getAllByRole('row')
      .map(cells)
    expect(rows).toEqual([
      ['Ticket type', 'Price', 'Sold', 'Revenue', 'Left'],
      ['Regular', '£199.00', '2', '£398.00', '40'],
      ['VIP', '£349.00', '2', '£698.00', '9'],
      ['Total', '', '4', '£1,096.00', '49'],
    ])
  })

  it('lists the orders with buyer, tickets, total, purchase time and check-in in the venue time', () => {
    render(<EventSales event={event} report={report} />)
    const table = within(screen.getByRole('region', { name: 'Orders' })).getByRole('table')
    const [header, alan, ada] = within(table).getAllByRole('row')
    expect(cells(header!)).toEqual([
      'Buyer',
      'Email',
      'Ticket type',
      'Quantity',
      'Total',
      'Bought at',
      'Checked in',
    ])
    expect(cells(alan!)).toEqual([
      'Alan TuringTX-BBBB2222',
      'alan@bletchley.example',
      '1 × VIP',
      '1',
      '£349.00',
      'Dec 3, 2026, 9:30 AM',
      'No',
    ])
    expect(cells(ada!)).toEqual([
      'Ada LovelaceTX-AAAA2222',
      'ada@example.com',
      '2 × Regular, 1 × VIP',
      '3',
      '£747.00',
      'Dec 2, 2026, 12:00 PM',
      'Yes, Mar 18, 2027, 6:42 PM',
    ])
  })

  it('filters the orders by name or email as you type, and the CSV links follow', async () => {
    const user = userEvent.setup()
    render(<EventSales event={event} report={report} />)
    const csv = screen.getByRole('link', { name: 'Download orders (CSV)' })
    expect(csv).toHaveAttribute('href', '/organizer/events/gig-a1b2c3/sales.csv')
    expect(csv).toHaveAttribute('download')
    const attendeesCsv = screen.getByRole('link', { name: 'Download attendees (CSV)' })
    expect(attendeesCsv).toHaveAttribute('href', '/organizer/events/gig-a1b2c3/attendees.csv')
    expect(attendeesCsv).toHaveAttribute('download')
    expect(screen.getByRole('status')).toHaveTextContent('2 orders')

    const search = screen.getByRole('searchbox', { name: 'Search by name or email' })
    await user.type(search, 'BLETCHLEY')
    expect(screen.getByRole('status')).toHaveTextContent('1 order of 2 match “BLETCHLEY”')
    expect(screen.getByText('Alan Turing')).toBeInTheDocument()
    expect(screen.queryByText('Ada Lovelace')).not.toBeInTheDocument()
    expect(csv).toHaveAttribute('href', '/organizer/events/gig-a1b2c3/sales.csv?q=BLETCHLEY')
    expect(attendeesCsv).toHaveAttribute('href', '/organizer/events/gig-a1b2c3/attendees.csv?q=BLETCHLEY')

    await user.clear(search)
    await user.type(search, 'ada lovelace')
    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument()
    expect(screen.queryByText('Alan Turing')).not.toBeInTheDocument()

    await user.clear(search)
    await user.type(search, 'nobody')
    expect(screen.getByRole('status')).toHaveTextContent('0 orders of 2 match “nobody”')
    expect(screen.queryByRole('region', { name: 'Orders' })).not.toBeInTheDocument()
  })

  it('starts with the search from the URL, and the form works without JavaScript', () => {
    render(<EventSales event={event} report={report} initialQuery="ada" />)
    const search = screen.getByRole('searchbox')
    expect(search).toHaveValue('ada')
    expect(search).toHaveAttribute('name', 'q')
    expect(search.closest('form')).toHaveAttribute('action', '/organizer/events/gig-a1b2c3/sales')
    expect(search.closest('form')).toHaveAttribute('method', 'get')
    expect(screen.queryByText('Alan Turing')).not.toBeInTheDocument()
  })

  it('says when there are no orders yet, and when everything is sold', () => {
    render(<EventSales event={event} report={salesReport({ ticketTypes: ticketTypes.map((t) => ({ ...t, available: 0 })) }, [])} />)
    expect(screen.getByText('No orders yet.')).toBeInTheDocument()
    expect(screen.queryByRole('searchbox')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: /^Download/ })).not.toBeInTheDocument()
    expect(stat('Tickets left')).toHaveTextContent('0Sold out')
  })
})
