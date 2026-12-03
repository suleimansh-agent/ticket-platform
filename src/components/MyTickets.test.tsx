import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { plainOrder, seatedOrder } from '../test/orders'
import { MyTickets } from './MyTickets'

describe('MyTickets', () => {
  it('starts with an email form that posts to /tickets', () => {
    render(<MyTickets email="" orders={null} />)
    expect(screen.getByRole('heading', { level: 1, name: 'My tickets' })).toBeInTheDocument()
    const email = screen.getByLabelText('Email')
    expect(email).toHaveAttribute('type', 'email')
    expect(email.closest('form')).toHaveAttribute('action', '/tickets')
    expect(email.closest('form')).toHaveAttribute('method', 'post')
    expect(screen.getByRole('button', { name: 'Find my tickets' })).toBeInTheDocument()
    expect(screen.queryByRole('status')).not.toBeInTheDocument()
  })

  it('shows what was wrong with the email', () => {
    render(<MyTickets email="ada@" error="Enter a valid email address, like name@example.com." orders={null} />)
    expect(screen.getByLabelText('Email')).toHaveValue('ada@')
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription('Enter a valid email address, like name@example.com.')
  })

  it('says when no order was bought with the email', () => {
    render(<MyTickets email="nobody@example.com" orders={[]} />)
    expect(screen.getByRole('status')).toHaveTextContent('We found no orders for nobody@example.com.')
  })

  it('lists each order in the given order with event, date, venue, tickets, seats, total and a ticket link', () => {
    const orders = [seatedOrder(), plainOrder({ checkedInAt: '2027-03-18T08:40:00.000Z' })]
    render(<MyTickets email="ada@example.com" orders={orders} />)
    expect(screen.getByRole('status')).toHaveTextContent('2 orders for ada@example.com')

    const cards = screen.getAllByRole('article')
    expect(cards.map((card) => within(card).getByRole('heading').textContent)).toEqual([
      'Winter Chamber Concert',
      'Frontend Summit 2027',
    ])

    const concert = within(cards[0])
    expect(concert.getByText(/Sat, Jan 23, 2027, 7:30 PM/)).toBeInTheDocument()
    expect(concert.getByText(/Lindenhof Theatre, Vienna/)).toBeInTheDocument()
    expect(concert.getByText('2 × VIP')).toBeInTheDocument()
    expect(concert.getByText('Stalls, row A, seat 1; Stalls, row A, seat 2')).toBeInTheDocument()
    expect(concert.getByText('Total').nextSibling).toHaveTextContent('€160.00')
    expect(concert.getByText('TX-SEAT2222', { selector: '.order-number' })).toBeInTheDocument()
    expect(concert.getByText('Dec 3, 2026')).toBeInTheDocument()
    expect(concert.queryByText('checked in')).not.toBeInTheDocument()
    expect(concert.getByRole('link', { name: /^Show ticket\s*TX-SEAT2222$/ })).toHaveAttribute('href', '/tickets/TX-SEAT2222')

    const summit = within(cards[1])
    expect(summit.getByText('2 × Regular')).toBeInTheDocument()
    expect(summit.getByText('1 × VIP')).toBeInTheDocument()
    expect(summit.getByText('£747.00')).toBeInTheDocument()
    expect(summit.getByText('checked in')).toBeInTheDocument()
    expect(summit.getByRole('link', { name: /^Show ticket\s*TX-AAAA2222$/ })).toHaveAttribute('href', '/tickets/TX-AAAA2222')
  })
})
