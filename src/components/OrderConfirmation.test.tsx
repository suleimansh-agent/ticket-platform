import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Order } from '../data/types'
import { OrderConfirmation } from './OrderConfirmation'

const order: Order = {
  id: 'TX-AAAA2222',
  event: {
    id: 'frontend-summit-2027',
    name: 'Frontend Summit 2027',
    startsAt: '2027-03-18T09:00:00+00:00',
    timeZone: 'Europe/London',
    venue: { name: 'Riverside Hall', city: 'London', address: '1 Thames Walk' },
    currency: 'GBP',
  },
  buyer: { name: 'Ada Lovelace', email: 'ada@example.com' },
  lines: [
    { ticketTypeId: 'regular', name: 'Regular', unitPriceCents: 19900, quantity: 2 },
    { ticketTypeId: 'vip', name: 'VIP', unitPriceCents: 34900, quantity: 1 },
  ],
  totalCents: 74700,
  createdAt: '2026-12-02T12:00:00.000Z',
}

describe('OrderConfirmation', () => {
  it('shows the order number, the tickets and the total', () => {
    render(<OrderConfirmation order={order} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Thank you, Ada Lovelace!' })).toBeInTheDocument()
    expect(screen.getByText('TX-AAAA2222')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Frontend Summit 2027' })).toHaveAttribute(
      'href',
      '/events/frontend-summit-2027',
    )
    expect(screen.getByText('2 × Regular')).toBeInTheDocument()
    expect(screen.getByText('£398.00')).toBeInTheDocument()
    expect(screen.getByText('£349.00')).toBeInTheDocument()
    expect(screen.getByText('£747.00')).toBeInTheDocument()
    expect(screen.getByText(/ada@example\.com/)).toBeInTheDocument()
  })
})
