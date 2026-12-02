import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { Order } from '../data/types'
import { OrderConfirmation } from './OrderConfirmation'

const order: Order = {
  id: 'TX-SEAT2222',
  event: {
    id: 'winter-chamber-concert',
    name: 'Winter Chamber Concert',
    startsAt: '2027-01-23T19:30:00+01:00',
    timeZone: 'Europe/Vienna',
    venue: { name: 'Lindenhof Theatre', city: 'Vienna', address: 'Lindengasse 21' },
    currency: 'EUR',
  },
  buyer: { name: 'Ada Lovelace', email: 'ada@example.com' },
  lines: [
    {
      ticketTypeId: 'vip',
      name: 'VIP',
      unitPriceCents: 8000,
      quantity: 2,
      seats: [
        { id: 'stalls-A-1', label: 'Stalls, row A, seat 1' },
        { id: 'stalls-A-2', label: 'Stalls, row A, seat 2' },
      ],
    },
  ],
  totalCents: 16000,
  createdAt: '2026-12-03T12:00:00.000Z',
}

describe('OrderConfirmation with seats', () => {
  it('lists the seats bought', () => {
    render(<OrderConfirmation order={order} />)
    expect(screen.getByText('2 × VIP')).toBeInTheDocument()
    expect(screen.getByText('Stalls, row A, seat 1; Stalls, row A, seat 2')).toBeInTheDocument()
    expect(screen.getAllByText('€160.00')).toHaveLength(2)
  })
})
