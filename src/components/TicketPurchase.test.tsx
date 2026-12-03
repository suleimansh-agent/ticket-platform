import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Event } from '../data/types'
import type { PlaceOrderRequest, PlaceOrderResult } from '../lib/checkout'
import { TicketPurchase } from './TicketPurchase'

const event: Event = {
  id: 'gig',
  name: 'Gig',
  description: 'A gig.',
  startsAt: '2027-01-01T20:00:00+01:00',
  timeZone: 'Europe/Berlin',
  venue: { name: 'Hall', city: 'Berlin', address: 'Street 1' },
  currency: 'EUR',
  ticketTypes: [
    { id: 'regular', name: 'Regular', priceCents: 2500, available: 100 },
    { id: 'vip', name: 'VIP', priceCents: 8000, available: 3 },
    { id: 'balcony', name: 'Balcony', priceCents: 1500, available: 0 },
  ],
}

function setup(
  placeOrder = vi.fn<(r: PlaceOrderRequest) => Promise<PlaceOrderResult>>().mockResolvedValue({
    ok: true,
    orderId: 'TX-TEST2345',
  }),
  ev: Event = event,
) {
  const onOrderPlaced = vi.fn()
  const user = userEvent.setup()
  render(<TicketPurchase event={ev} placeOrder={placeOrder} onOrderPlaced={onOrderPlaced} />)
  return { user, placeOrder, onOrderPlaced }
}

async function fillIn(user: ReturnType<typeof userEvent.setup>) {
  await user.selectOptions(screen.getByLabelText('Regular'), '2')
  await user.selectOptions(screen.getByLabelText('VIP'), '1')
  await user.type(screen.getByLabelText('Name'), 'Ada Lovelace')
  await user.type(screen.getByLabelText('Email'), 'ada@example.com')
}

const total = () => screen.getByText(/^Total/).textContent

describe('TicketPurchase', () => {
  it('lists ticket types with prices and how many are left', () => {
    setup()
    expect(screen.getByText('€25.00')).toBeInTheDocument()
    expect(screen.getByText('100 left · max 10 per order')).toBeInTheDocument()
    expect(screen.getByText('3 left')).toBeInTheDocument()
  })

  it('tells the buyer about the per-order limit only where it cuts the list short', () => {
    setup()
    expect(screen.getByLabelText('Regular')).toHaveAccessibleDescription('100 left · max 10 per order')
    expect(screen.getByLabelText('VIP')).toHaveAccessibleDescription('3 left')
  })

  it('offers at most what is left, capped at 10 per type', () => {
    setup()
    const options = (label: string) =>
      [...(screen.getByLabelText(label) as HTMLSelectElement).options].map((o) => o.value)
    expect(options('Regular')).toEqual(['0', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'])
    expect(options('VIP')).toEqual(['0', '1', '2', '3'])
  })

  it('does not let anyone pick a sold-out type', () => {
    setup()
    expect(screen.queryByLabelText('Balcony')).not.toBeInTheDocument()
    expect(screen.getByText('Sold out')).toBeInTheDocument()
  })

  it('updates the total as quantities change', async () => {
    const { user } = setup()
    expect(total()).toBe('Total: €0.00')
    await user.selectOptions(screen.getByLabelText('Regular'), '2')
    expect(total()).toBe('Total (2 tickets): €50.00')
    await user.selectOptions(screen.getByLabelText('VIP'), '1')
    expect(total()).toBe('Total (3 tickets): €130.00')
  })

  it('goes through payment and reports the new order', async () => {
    const { user, placeOrder, onOrderPlaced } = setup()
    await fillIn(user)
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))

    expect(screen.getByRole('heading', { name: 'Payment' })).toBeInTheDocument()
    expect(screen.getByText('2 × Regular')).toBeInTheDocument()
    expect(screen.getByText('1 × VIP')).toBeInTheDocument()
    expect(screen.getByText('Tickets for Ada Lovelace (ada@example.com)')).toBeInTheDocument()
    expect(placeOrder).not.toHaveBeenCalled()

    await user.click(screen.getByRole('button', { name: 'Pay €130.00' }))
    expect(placeOrder).toHaveBeenCalledWith({
      eventId: 'gig',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      tickets: { regular: 2, vip: 1 },
    })
    expect(onOrderPlaced).toHaveBeenCalledWith('TX-TEST2345')
  })

  it('can go back from payment and keep the selection', async () => {
    const { user } = setup()
    await fillIn(user)
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    await user.click(screen.getByRole('button', { name: 'Back' }))
    expect(screen.getByLabelText('Regular')).toHaveValue('2')
    expect(screen.getByLabelText('Name')).toHaveValue('Ada Lovelace')
  })

  it('asks for at least one ticket', async () => {
    const { user } = setup()
    await user.type(screen.getByLabelText('Name'), 'Ada')
    await user.type(screen.getByLabelText('Email'), 'ada@example.com')
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Choose at least one ticket.')
    expect(screen.queryByRole('heading', { name: 'Payment' })).not.toBeInTheDocument()
  })

  it('asks for a name and a valid email', async () => {
    const { user } = setup()
    await user.selectOptions(screen.getByLabelText('Regular'), '1')
    await user.type(screen.getByLabelText('Email'), 'not-an-email')
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    expect(screen.getByLabelText('Name')).toHaveAccessibleDescription('Enter your name.')
    expect(screen.getByLabelText('Email')).toHaveAccessibleDescription(/valid email/)
    expect(screen.queryByRole('heading', { name: 'Payment' })).not.toBeInTheDocument()
  })

  it('shows the new counts when tickets ran out during checkout', async () => {
    const placeOrder = vi.fn().mockResolvedValue({
      ok: false,
      error: 'Sorry, there are not enough tickets left for your selection.',
      ticketTypes: [
        { id: 'regular', name: 'Regular', priceCents: 2500, available: 100 },
        { id: 'vip', name: 'VIP', priceCents: 8000, available: 0 },
        { id: 'balcony', name: 'Balcony', priceCents: 1500, available: 0 },
      ],
    })
    const { user, onOrderPlaced } = setup(placeOrder)
    await fillIn(user)
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    await user.click(screen.getByRole('button', { name: 'Pay €130.00' }))

    expect(onOrderPlaced).not.toHaveBeenCalled()
    expect(screen.getByRole('alert')).toHaveTextContent('not enough tickets left')
    expect(screen.queryByLabelText('VIP')).not.toBeInTheDocument()
    expect(screen.getAllByText('Sold out')).toHaveLength(2)
    expect(total()).toBe('Total (2 tickets): €50.00')
  })

  it('stays on the payment step when the order fails for another reason', async () => {
    const placeOrder = vi.fn().mockRejectedValue(new Error('network down'))
    const { user } = setup(placeOrder)
    await fillIn(user)
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    await user.click(screen.getByRole('button', { name: 'Pay €130.00' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Something went wrong')
    expect(screen.getByRole('button', { name: 'Pay €130.00' })).toBeEnabled()
  })

  it('disables Pay while the order is being placed', async () => {
    let resolve!: (r: PlaceOrderResult) => void
    const placeOrder = vi.fn(() => new Promise<PlaceOrderResult>((r) => (resolve = r)))
    const { user } = setup(placeOrder)
    await fillIn(user)
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    await user.click(screen.getByRole('button', { name: 'Pay €130.00' }))
    expect(screen.getByRole('button', { name: 'Paying…' })).toBeDisabled()
    resolve({ ok: true, orderId: 'TX-TEST2345' })
  })

  it('says when everything is sold out', () => {
    setup(undefined, { ...event, ticketTypes: event.ticketTypes.map((t) => ({ ...t, available: 0 })) })
    expect(screen.getByText('All tickets for this event are sold out.')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Continue to payment' })).not.toBeInTheDocument()
  })
})
