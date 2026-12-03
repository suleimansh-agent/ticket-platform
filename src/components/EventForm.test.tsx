import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { emptyEventValues } from '../organizer/eventForm'
import { EventForm } from './EventForm'

const values = () => ({
  ...emptyEventValues(),
  ticketTypes: [
    { id: 't1', name: 'Standard', price: '25.00', quantity: '100' },
    { id: 't2', name: 'VIP', price: '80.00', quantity: '20' },
    { id: '', name: 'Student', price: '15.00', quantity: '50' },
  ],
})

const renderForm = (sold: Record<string, number> = {}) =>
  render(<EventForm action="/x" values={values()} errors={{}} timeZones={['Europe/Vienna']} submitLabel="Save" sold={sold} />)

describe('EventForm ticket types', () => {
  it('shows the column headings once, however many ticket rows there are', () => {
    const { container } = renderForm()
    const heads = container.querySelectorAll('.ticket-editor__head:not(.seat-editor__head)')
    expect(heads).toHaveLength(1)
    expect([...heads[0].querySelectorAll('span')].map((s) => s.textContent)).toEqual(['Ticket name', 'Price', 'How many', ''])
    // Hidden from screen readers: each input still has its own label.
    expect(heads[0]).toHaveAttribute('aria-hidden', 'true')
    expect(screen.getAllByLabelText('Ticket name')).toHaveLength(3)
    expect(screen.getAllByLabelText('Price')).toHaveLength(3)
    expect(screen.getAllByLabelText('How many')).toHaveLength(3)
  })

  it('keeps the heading row in step with the rows when the venue is seated', async () => {
    const user = userEvent.setup()
    const { container } = renderForm()
    const quantityHeading = container.querySelector('.ticket-editor__head:not(.seat-editor__head) span:nth-child(3)')!
    expect(quantityHeading).toBeVisible()
    await user.click(screen.getByRole('checkbox', { name: 'This venue has numbered seats' }))
    expect(quantityHeading).not.toBeVisible()
    const seatHeads = container.querySelectorAll('.seat-editor__head')
    expect(seatHeads).toHaveLength(1)
    expect([...seatHeads[0].querySelectorAll('span')].map((s) => s.textContent)).toEqual([
      'Section',
      'Rows',
      'Seats per row',
      'Ticket type',
      '',
    ])
  })

  it('still describes the quantity with how many are sold', () => {
    renderForm({ t1: 12 })
    expect(screen.getAllByLabelText('How many')[0]).toHaveAccessibleDescription('12 sold')
  })
})
