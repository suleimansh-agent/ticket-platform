import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import type { Event } from '../data/types'
import type { PlaceOrderRequest, PlaceOrderResult } from '../lib/checkout'
import type { DiscountCheckResult } from '../lib/discounts'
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
  ],
}

const checkEarly = async (_eventId: string, code: string): Promise<DiscountCheckResult> =>
  code.trim().toUpperCase() === 'EARLY20'
    ? { ok: true, code: 'EARLY20', percentOff: 20 }
    : { ok: false, error: 'This discount code doesn’t exist for this event. Check the spelling.' }

function setup({
  placeOrder = vi.fn<(r: PlaceOrderRequest) => Promise<PlaceOrderResult>>().mockResolvedValue({ ok: true, orderId: 'TX-TEST2345' }),
  checkDiscount = vi.fn(checkEarly),
}: {
  placeOrder?: ReturnType<typeof vi.fn<(r: PlaceOrderRequest) => Promise<PlaceOrderResult>>>
  checkDiscount?: ReturnType<typeof vi.fn<(eventId: string, code: string) => Promise<DiscountCheckResult>>>
} = {}) {
  const user = userEvent.setup()
  render(<TicketPurchase event={event} placeOrder={placeOrder} checkDiscount={checkDiscount} onOrderPlaced={vi.fn()} />)
  return { user, placeOrder, checkDiscount }
}

async function pick(user: ReturnType<typeof userEvent.setup>) {
  // 2 × 25 + 80 = 130
  await user.selectOptions(screen.getByLabelText('Regular'), '2')
  await user.selectOptions(screen.getByLabelText('VIP'), '1')
  await user.type(screen.getByLabelText('Name'), 'Ada Lovelace')
  await user.type(screen.getByLabelText('Email'), 'ada@example.com')
}

const total = () => screen.getByText(/^Total/).textContent

describe('TicketPurchase with discount codes', () => {
  it('asks for a code only when the page can check one', () => {
    render(<TicketPurchase event={event} placeOrder={vi.fn()} onOrderPlaced={vi.fn()} />)
    expect(screen.queryByLabelText('Discount code')).not.toBeInTheDocument()
  })

  it('shows the new total once a code is applied, and sends the code with the order', async () => {
    const { user, placeOrder, checkDiscount } = setup()
    await pick(user)
    await user.type(screen.getByLabelText('Discount code'), 'early20')
    await user.click(screen.getByRole('button', { name: 'Apply' }))

    expect(checkDiscount).toHaveBeenCalledWith('gig', 'early20')
    expect(screen.getByRole('status')).toHaveTextContent('Discount code EARLY20 applied: 20% off.')
    expect(screen.getByText('Subtotal').nextSibling).toHaveTextContent('€130.00')
    expect(screen.getByText('Discount EARLY20 (20% off)').nextSibling).toHaveTextContent('−€26.00')
    expect(total()).toBe('Total (3 tickets): €104.00')

    // The total follows the selection.
    await user.selectOptions(screen.getByLabelText('VIP'), '0')
    expect(total()).toBe('Total (2 tickets): €40.00')
    await user.selectOptions(screen.getByLabelText('VIP'), '1')

    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    expect(screen.getByText('Discount EARLY20 (20% off)').nextSibling).toHaveTextContent('−€26.00')
    await user.click(screen.getByRole('button', { name: 'Pay €104.00' }))
    expect(placeOrder).toHaveBeenCalledWith({
      eventId: 'gig',
      name: 'Ada Lovelace',
      email: 'ada@example.com',
      tickets: { regular: 2, vip: 1 },
      discountCode: 'EARLY20',
    })
  })

  it('applies the code with Enter in its field, without going to payment', async () => {
    const { user } = setup()
    await pick(user)
    await user.type(screen.getByLabelText('Discount code'), 'EARLY20{Enter}')
    expect(total()).toBe('Total (3 tickets): €104.00')
    expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeInTheDocument()
  })

  it('says why a code does not work and keeps the full price', async () => {
    const { user } = setup()
    await pick(user)
    await user.type(screen.getByLabelText('Discount code'), 'NOPE')
    await user.click(screen.getByRole('button', { name: 'Apply' }))
    expect(screen.getByLabelText('Discount code')).toHaveAccessibleDescription(
      'This discount code doesn’t exist for this event. Check the spelling.',
    )
    expect(total()).toBe('Total (3 tickets): €130.00')
  })

  it('applies a code typed but not applied before going to payment, or stops there when it does not work', async () => {
    const { user } = setup()
    await pick(user)
    await user.type(screen.getByLabelText('Discount code'), 'NOPE')
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    expect(screen.getByRole('button', { name: 'Continue to payment' })).toBeInTheDocument()

    await user.clear(screen.getByLabelText('Discount code'))
    await user.type(screen.getByLabelText('Discount code'), 'early20')
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    expect(screen.getByRole('button', { name: 'Pay €104.00' })).toBeInTheDocument()
  })

  it('can take the code off again', async () => {
    const { user } = setup()
    await pick(user)
    await user.type(screen.getByLabelText('Discount code'), 'EARLY20{Enter}')
    await user.click(screen.getByRole('button', { name: 'Remove code EARLY20' }))
    expect(total()).toBe('Total (3 tickets): €130.00')
    expect(screen.queryByText('Subtotal')).not.toBeInTheDocument()
  })

  it('goes back to the full price when the code ran out before paying', async () => {
    const placeOrder = vi.fn<(r: PlaceOrderRequest) => Promise<PlaceOrderResult>>().mockResolvedValue({
      ok: false,
      error: 'This discount code has been used up.',
      discountRejected: true,
    })
    const { user } = setup({ placeOrder })
    await pick(user)
    await user.type(screen.getByLabelText('Discount code'), 'EARLY20{Enter}')
    await user.click(screen.getByRole('button', { name: 'Continue to payment' }))
    await user.click(screen.getByRole('button', { name: 'Pay €104.00' }))

    expect(screen.getByRole('alert')).toHaveTextContent('This discount code has been used up. Your total is shown without it.')
    expect(total()).toBe('Total (3 tickets): €130.00')
    expect(screen.getByLabelText('Discount code')).toHaveValue('')
  })
})
