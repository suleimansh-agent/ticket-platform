import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { OrganizerEventList } from './OrganizerEventList'

describe('OrganizerEventList', () => {
  it('links each event to its sales and check-in pages', () => {
    render(
      <OrganizerEventList
        events={[
          {
            id: 'gig-a1b2c3',
            name: 'Gig',
            startsAt: '2027-01-01T20:00:00+00:00',
            timeZone: 'UTC',
            currency: 'EUR',
            venue: { name: 'Hall', city: 'Town', address: 'Street 1' },
            priceFromCents: 1000,
            soldOut: false,
            sold: 3,
            forSale: 100,
          },
        ]}
      />,
    )
    expect(screen.getByRole('link', { name: /^Sales\s*Gig$/ })).toHaveAttribute('href', '/organizer/events/gig-a1b2c3/sales')
    expect(screen.getByRole('link', { name: /^Check in\s*Gig$/ })).toHaveAttribute('href', '/organizer/events/gig-a1b2c3/check-in')
    // Edit, Sales, Check in and View look like a matching set of buttons.
    for (const name of [/^Edit\s*Gig$/, /^Sales\s*Gig$/, /^Check in\s*Gig$/, /^View\s*Gig$/]) {
      expect(screen.getByRole('link', { name })).toHaveClass('button', 'button--secondary', 'button--small')
    }
  })
})
