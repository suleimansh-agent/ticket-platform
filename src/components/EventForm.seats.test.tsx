import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it } from 'vitest'
import { sampleEvents } from '../data/sampleEvents'
import { emptyEventValues, eventToFormValues } from '../organizer/eventForm'
import { EventForm } from './EventForm'

const renderForm = (values = emptyEventValues(), errors = {}) =>
  render(<EventForm action="/x" values={values} errors={errors} timeZones={['Europe/Vienna']} submitLabel="Save" />)

describe('EventForm seat map', () => {
  it('shows the seat blocks and hides the ticket quantities once the venue has numbered seats', async () => {
    const user = userEvent.setup()
    renderForm()
    const seated = screen.getByRole('checkbox', { name: 'This venue has numbered seats' })
    expect(seated).not.toBeChecked()
    expect(screen.getByLabelText('Section')).not.toBeVisible()
    expect(screen.getByLabelText('How many')).toBeVisible()

    await user.click(seated)
    expect(screen.getByLabelText('Section')).toBeVisible()
    expect(screen.getByLabelText('How many')).not.toBeVisible()

    await user.click(screen.getByRole('button', { name: 'Add seat block' }))
    expect(screen.getAllByLabelText('Rows')).toHaveLength(2)
  })

  it('suggests the ticket type names typed above for each block', async () => {
    const user = userEvent.setup()
    const { container } = renderForm()
    await user.clear(screen.getByLabelText('Ticket name'))
    await user.type(screen.getByLabelText('Ticket name'), 'Front row')
    const options = [...container.querySelectorAll('datalist option')].map((o) => o.getAttribute('value'))
    expect(options).toEqual(['Front row'])
  })

  it('fills in an existing seat map and shows errors next to its block', () => {
    const event = sampleEvents.find((e) => e.venue.seatMap)!
    renderForm(eventToFormValues(event), { 'seatBlocks.1.rows': 'Enter rows like A-C, 1-5 or A, B, D.' })
    expect(screen.getByRole('checkbox', { name: 'This venue has numbered seats' })).toBeChecked()
    expect(screen.getAllByLabelText('Rows').map((el) => (el as HTMLInputElement).value)).toEqual(['A-B', 'C-F', 'A-C'])
    expect(screen.getAllByLabelText('Rows')[1]).toHaveAccessibleDescription('Enter rows like A-C, 1-5 or A, B, D.')
  })
})
