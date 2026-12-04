import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { DiscountCodes, type DiscountCodesProps } from './DiscountCodes'

const props: DiscountCodesProps = {
  event: { id: 'gig', name: 'Gig', startsAt: '2027-01-01T20:00:00+01:00', timeZone: 'Europe/Berlin', venueName: 'Hall' },
  codes: [
    { code: 'EARLY20', percentOff: 20, uses: 12, maxUses: 50, lastDay: '2027-01-31', status: 'active' },
    { code: 'FRIENDS', percentOff: 50, uses: 5, maxUses: 5, lastDay: '2027-02-28', status: 'used-up' },
    { code: 'PRESALE', percentOff: 10, uses: 3, maxUses: 100, lastDay: '2026-11-30', status: 'expired' },
  ],
  values: { code: '', percentOff: '', maxUses: '', lastDay: '' },
  errors: {},
  created: null,
  today: '2026-12-04',
}

describe('DiscountCodes', () => {
  it('lists each code with its discount, how many times it was used, its last day and whether it works', () => {
    render(<DiscountCodes {...props} />)
    const rows = within(screen.getByRole('region', { name: 'Discount codes' })).getAllByRole('row')
    expect(rows.map((row) => [...row.querySelectorAll('th, td')].map((cell) => cell.textContent))).toEqual([
      ['Code', 'Discount', 'Used', 'Last day', 'Status'],
      ['EARLY20', '20% off', '12 of 50', 'Jan 31, 2027', 'Active'],
      ['FRIENDS', '50% off', '5 of 5', 'Feb 28, 2027', 'Used up'],
      ['PRESALE', '10% off', '3 of 100', 'Nov 30, 2026', 'Expired'],
    ])
  })

  it('says when there are no codes yet', () => {
    render(<DiscountCodes {...props} codes={[]} />)
    expect(screen.getByText('No discount codes yet. Create one below.')).toBeInTheDocument()
  })

  it('has a form posting a new code to the page, with the last day in venue time', () => {
    render(<DiscountCodes {...props} />)
    expect(screen.getByRole('button', { name: 'Create code' }).closest('form')).toHaveAttribute('action', '/organizer/events/gig/discounts')
    expect(screen.getByLabelText('Code')).toHaveAttribute('name', 'code')
    expect(screen.getByLabelText('Percent off')).toHaveAttribute('name', 'percentOff')
    expect(screen.getByLabelText('How many times it can be used')).toHaveAttribute('name', 'maxUses')
    expect(screen.getByLabelText('Last day')).toHaveAttribute('min', '2026-12-04')
    expect(screen.getByLabelText('Last day')).toHaveAccessibleDescription(
      'The code works until the end of this day, venue time (Europe/Berlin).',
    )
  })

  it('shows the values sent and what was wrong with them', () => {
    render(
      <DiscountCodes
        {...props}
        values={{ code: 'EARLY20', percentOff: '120', maxUses: '50', lastDay: '2027-01-31' }}
        errors={{ percentOff: 'Enter a whole number from 1 to 100.' }}
      />,
    )
    expect(screen.getByRole('alert')).toHaveTextContent('Please fix the field marked below.')
    expect(screen.getByLabelText('Percent off')).toHaveValue(120)
    expect(screen.getByLabelText('Percent off')).toHaveAccessibleDescription(/Enter a whole number from 1 to 100\./)
  })

  it('confirms a code just created', () => {
    render(<DiscountCodes {...props} created="EARLY20" />)
    expect(screen.getByRole('status')).toHaveTextContent('Created EARLY20. Buyers can use it at checkout now.')
  })
})
