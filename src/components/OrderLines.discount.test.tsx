import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { plainOrder } from '../test/orders'
import { OrderConfirmation } from './OrderConfirmation'

describe('an order with a discount code', () => {
  it('shows the code and what it took off before the total paid', () => {
    const order = plainOrder({ discount: { code: 'EARLY20', percentOff: 20, amountCents: 14940 }, totalCents: 59760 })
    render(<OrderConfirmation order={order} />)
    const items = screen.getAllByRole('listitem').map((li) => li.textContent)
    expect(items.slice(-2)).toEqual(['Discount EARLY20 (20% off)−£149.40', 'Total paid£597.60'])
  })
})
