import { render, screen, within } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { sampleEvents } from '../data/sampleEvents'
import { toEventSummary } from '../data/summary'
import { EventList } from './EventList'

describe('EventList', () => {
  it('shows name, date, place and starting price for each event', () => {
    render(<EventList events={sampleEvents.map(toEventSummary)} />)
    const cards = screen.getAllByRole('link')
    expect(cards).toHaveLength(sampleEvents.length)

    const summit = screen.getByRole('link', { name: /Frontend Summit 2027/ })
    expect(summit).toHaveAttribute('href', '/events/frontend-summit-2027')
    expect(within(summit).getByText('Riverside Hall, London')).toBeInTheDocument()
    expect(within(summit).getByText('From £79.00')).toBeInTheDocument()
    expect(within(summit).getByText(/Mar 18, 2027/)).toBeInTheDocument()
  })

  it('shows a message when there are no events', () => {
    render(<EventList events={[]} />)
    expect(screen.getByText('No upcoming events yet.')).toBeInTheDocument()
  })
})
