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

  it('starts the price at the cheapest ticket type that is still on sale', () => {
    const [jazz] = sampleEvents
    const event = {
      ...jazz!,
      ticketTypes: [
        { id: 'early', name: 'Early', priceCents: 1500, available: 0 },
        { id: 'standard', name: 'Standard', priceCents: 2500, available: 10 },
      ],
    }
    render(<EventList events={[toEventSummary(event)]} />)
    expect(screen.getByText('From €25.00')).toBeInTheDocument()
  })

  it('shows "Sold out" when no ticket type has tickets left', () => {
    const [jazz] = sampleEvents
    const event = { ...jazz!, ticketTypes: jazz!.ticketTypes.map((t) => ({ ...t, available: 0 })) }
    render(<EventList events={[toEventSummary(event)]} />)
    const card = screen.getByRole('link', { name: /Midnight Jazz Session/ })
    expect(within(card).getByText('Sold out')).toBeInTheDocument()
    expect(within(card).queryByText(/From/)).not.toBeInTheDocument()
  })

  it('shows "Tickets soon" when no ticket types are defined yet', () => {
    const [jazz] = sampleEvents
    render(<EventList events={[toEventSummary({ ...jazz!, ticketTypes: [] })]} />)
    expect(screen.getByText('Tickets soon')).toBeInTheDocument()
  })

  it('shows a message when there are no events', () => {
    render(<EventList events={[]} />)
    expect(screen.getByText('No events yet.')).toBeInTheDocument()
    expect(screen.queryByRole('list')).not.toBeInTheDocument()
  })
})
