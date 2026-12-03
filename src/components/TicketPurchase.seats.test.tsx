import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Event } from '../data/types'
import type { PlaceOrderRequest, PlaceOrderResult } from '../lib/checkout'
import { seatedEvent } from '../test/seatedEvent'
import { TicketPurchase } from './TicketPurchase'

function setup(
  placeOrder = vi.fn<(r: PlaceOrderRequest) => Promise<PlaceOrderResult>>().mockResolvedValue({
    ok: true,
    orderId: 'TX-TEST2345',
  }),
  event: Event = seatedEvent(),
) {
  const onOrderPlaced = vi.fn()
  const user = userEvent.setup()
  render(<TicketPurchase event={event} placeOrder={placeOrder} onOrderPlaced={onOrderPlaced} />)
  return { user, placeOrder, onOrderPlaced }
}

/** A seat button by the start of its label, e.g. seat('Stalls, row A, seat 1'). */
const seat = (label: string) => screen.getByRole('button', { name: new RegExp(`^${label},`) })
const total = () => screen.getByText(/^Total/).textContent

async function pickAndFillIn(user: ReturnType<typeof userEvent.setup>) {
  await user.click(seat('Stalls, row A, seat 1'))
  await user.click(seat('Balcony, row A, seat 2'))
  await user.type(screen.getByLabelText('Name'), 'Ada Lovelace')
  await user.type(screen.getByLabelText('Email'), 'ada@example.com')
}

describe('TicketPurchase for a seated event', () => {
  it('shows the seat map instead of quantities, with a legend of the ticket types', () => {
    setup()
    expect(screen.queryByRole('combobox')).not.toBeInTheDocument()
    const map = screen.getByRole('group', { name: 'Seat map' })
    expect(within(map).getAllByRole('button')).toHaveLength(8)
    const legend = screen.getByRole('list', { name: 'Legend' })
    expect(legend).toHaveTextContent('VIP €80.00')
    expect(legend).toHaveTextContent('Regular €30.00')
  })

  it('says up front how many seats one order can have', () => {
    setup()
    expect(screen.getByText('Pick up to 10 seats per order.')).toBeInTheDocument()
  })

  it('tells free, picked and taken seats apart, not only by color', async () => {
    const { user } = setup()
    expect(seat('Stalls, row A, seat 1')).toHaveAccessibleName('Stalls, row A, seat 1, VIP, €80.00, free')
    expect(seat('Stalls, row A, seat 1')).toHaveAttribute('aria-pressed', 'false')
    expect(seat('Stalls, row A, seat 1')).toHaveTextContent('1')

    await user.click(seat('Stalls, row A, seat 1'))
    expect(seat('Stalls, row A, seat 1')).toHaveAccessibleName('Stalls, row A, seat 1, VIP, €80.00, selected')
    expect(seat('Stalls, row A, seat 1')).toHaveAttribute('aria-pressed', 'true')
    expect(seat('Stalls, row A, seat 1')).toHaveTextContent('✓')

    expect(seat('Stalls, row A, seat 2')).toHaveAccessibleName('Stalls, row A, seat 2, VIP, €80.00, taken')
    expect(seat('Stalls, row A, seat 2')).toBeDisabled()
    expect(seat('Stalls, row A, seat 2')).toHaveTextContent('×')
  })

  it('selects and deselects seats, and the total follows', async () => {
    const { user } = setup()
    expect(total()).toBe('Total: €0.00')
    await user.click(seat('Stalls, row A, seat 1'))
    await user.click(seat('Stalls, row B, seat 3'))
    expect(total()).toBe('Total (2 seats): €110.00')
    expect(screen.getByText(/^Your seats:/)).toHaveTextContent(
      'Your seats: Stalls, row A, seat 1; Stalls, row B, seat 3',
    )
    await user.click(seat('Stalls, row A, seat 1'))
    expect(total()).toBe('Total (1 seat): €30.00')
  })

  it('does not let anyone pick a taken seat', async () => {
    const { user } = setup()
    await user.click(seat('Stalls, row A, seat 2'))
    expect(total()).toBe('Total: €0.00')
  })

  it('stops at 10 seats', async () => {
    const event = seatedEvent()
    const row = event.venue.seatMap!.sections[0]!.rows[1]!
    row.seats = Array.from({ length: 12 }, (_, i) => ({ id: `b-${i + 1}`, number: String(i + 1), ticketTypeId: 'regular' }))
    const { user } = setup(undefined, event)
    for (let i = 1; i <= 11; i++) await user.click(seat(`Stalls, row B, seat ${i}`))
    expect(screen.getByRole('alert')).toHaveTextContent('You can pick at most 10 seats in one order.')
    expect(seat('Stalls, row B, seat 11')).toHaveAttribute('aria-pressed', 'false')
    expect(total()).toBe('Total (10 seats): €300.00')
  })

  it('asks for at least one seat', async () => {
    const { user } = setup()
    await user.type(screen.getByLabelText('Name'), 'Ada')
    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose at least one seat.')
  })

  it('lists the seats on the payment step and orders them', async () => {
    const { user, placeOrder, onOrderPlaced } = setup()
    await pickAndFillIn(user)
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))

    expect(screen.getByText('1 × VIP')).toBeInTheDocument()
    expect(screen.getByText('Stalls, row A, seat 1')).toBeInTheDocument()
    expect(screen.getByText('1 × Regular')).toBeInTheDocument()
    expect(screen.getByText('Balcony, row A, seat 2')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Pay €110.00' }))
    expect(placeOrder).toHaveBeenCalledWith({
      eventId: 'recital',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      seats: ['stalls-A-1', 'balcony-A-2'],
    })
    expect(onOrderPlaced).toHaveBeenCalledWith('TX-TEST2345')
  })

  it('marks seats someone else just bought as taken and drops them from the pick', async () => {
    const placeOrder = vi.fn().mockResolvedValue({
      ok: false,
      error: 'Sorry, someone else just bought this seat: Balcony, row A, seat 2. Please pick another one.',
      ticketTypes: [
        { id: 'vip', name: 'VIP', priceCents: 8000, available: 2 },
        { id: 'regular', name: 'Regular', priceCents: 3000, available: 4 },
      ],
      takenSeatIds: ['stalls-A-2', 'balcony-A-2'],
    })
    const { user, onOrderPlaced } = setup(placeOrder)
    await pickAndFillIn(user)
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    await user.click(screen.getByRole('button', { name: 'Pay €110.00' }))

    expect(onOrderPlaced).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('someone else just bought this seat')
    expect(seat('Balcony, row A, seat 2')).toBeDisabled()
    expect(seat('Stalls, row A, seat 1')).toHaveAttribute('aria-pressed', 'true')
    expect(total()).toBe('Total (1 seat): €80.00')
  })

  it('says when every seat is sold', () => {
    const event = seatedEvent()
    event.takenSeatIds = event.venue.seatMap!.sections.flatMap((s) => s.rows.flatMap((r) => r.seats.map((x) => x.id)))
    event.ticketTypes = event.ticketTypes.map((t) => ({ ...t, available: 0 }))
    setup(undefined, event)
    expect(screen.getByText('All seats for this event are sold out.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue to payment' })).not.toBeInTheDocument()
  })
})
