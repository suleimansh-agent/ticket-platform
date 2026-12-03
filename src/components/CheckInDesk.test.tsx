import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import type { CheckedInOrder } from '../orders/checkIn'
import { CheckInDesk } from './CheckInDesk'

const event = {
  id: 'recital-a1b2c3',
  name: 'Recital',
  startsAt: '2027-01-01T19:00:00+01:00',
  timeZone: 'Europe/Vienna',
  venueName: 'Small Hall',
}

const order: CheckedInOrder = {
  id: 'TX-7K3P9QAB',
  buyerName: 'Ada Lovelace',
  lines: [
    {
      ticketTypeId: 'vip',
      name: 'VIP',
      unitPriceCents: 8000,
      quantity: 2,
      seats: [
        { id: 'stalls-A-1', label: 'Stalls, row A, seat 1' },
        { id: 'stalls-A-3', label: 'Stalls, row A, seat 3' },
      ],
    },
    { ticketTypeId: 'regular', name: 'Regular', unitPriceCents: 4000, quantity: 1 },
  ],
  checkedInAt: '2027-01-01T17:42:00.000Z',
}

describe('CheckInDesk', () => {
  it('has a focused order number field that posts to the event check-in URL', () => {
    render(<CheckInDesk event={event} outcome={null} />)
    expect(screen.getByRole('heading', { level: 1, name: 'Check in: Recital' })).toBeInTheDocument()
    const field = screen.getByLabelText('Order number')
    expect(field).toHaveFocus()
    expect(field).toHaveAttribute('name', 'code')
    expect(field).toHaveValue('')
    expect(field.closest('form')).toHaveAttribute('action', '/organizer/events/recital-a1b2c3/check-in')
    expect(field.closest('form')).toHaveAttribute('method', 'post')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('confirms a check-in with who and what to let in', () => {
    render(<CheckInDesk event={event} outcome={{ status: 'checked-in', code: 'tx-7k3p9qab', order }} />)
    const result = screen.getByRole('status')
    expect(result).toHaveTextContent('Checked in: TX-7K3P9QAB')
    expect(result).toHaveTextContent('Ada Lovelace')
    expect(result).toHaveTextContent('2 × VIP (Stalls, row A, seat 1; Stalls, row A, seat 3)')
    expect(result).toHaveTextContent('1 × Regular')
    // Ready for the next ticket.
    expect(screen.getByLabelText('Order number')).toHaveValue('')
  })

  it('says a used ticket was already checked in and when, in the venue time', () => {
    render(<CheckInDesk event={event} outcome={{ status: 'already-checked-in', code: 'TX-7K3P9QAB', order }} />)
    const result = screen.getByRole('alert')
    expect(result).toHaveTextContent('Already used: TX-7K3P9QAB')
    expect(result).toHaveTextContent('Checked in on Fri, Jan 1, 2027, 6:42 PM.')
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('explains unknown, foreign and malformed codes', () => {
    const { rerender } = render(<CheckInDesk event={event} outcome={{ status: 'not-found', code: 'TX-AAAAAAAA' }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('No order “TX-AAAAAAAA”')

    rerender(<CheckInDesk event={event} outcome={{ status: 'other-event', code: 'TX-AAAAAAAA' }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('This order is for a different event.')

    rerender(<CheckInDesk event={event} outcome={{ status: 'invalid', code: 'hello' }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('“hello” is not an order number')

    rerender(<CheckInDesk event={event} outcome={{ status: 'invalid', code: '' }} />)
    expect(screen.getByRole('alert')).toHaveTextContent('Type or paste an order number.')
  })
})
