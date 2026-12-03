import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { plainOrder } from '../test/orders'
import { OrderConfirmation } from './OrderConfirmation'

describe('OrderConfirmation links to the tickets', () => {
  it('links to the ticket page and to My tickets', () => {
    render(<OrderConfirmation order={plainOrder()} />)
    expect(screen.getByRole('link', { name: 'Show ticket' })).toHaveAttribute('href', '/tickets/TX-AAAA2222')
    expect(screen.getByRole('link', { name: 'My tickets' })).toHaveAttribute('href', '/tickets')
    expect(screen.getByText(/open My tickets and enter the email you bought with/)).toBeInTheDocument()
  })
})
