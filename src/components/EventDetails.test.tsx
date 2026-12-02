import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { sampleEvents } from '../data/sampleEvents'
import { EventDetails } from './EventDetails'

describe('EventDetails', () => {
  it('shows the event and its ticket types', () => {
    const event = sampleEvents[0]!
    render(<EventDetails event={event} />)
    expect(screen.getByRole('heading', { level: 1, name: event.name })).toBeInTheDocument()
    expect(screen.getByText(event.description)).toBeInTheDocument()
    expect(screen.getByText(event.venue.address)).toBeInTheDocument()
    expect(screen.getByText('Standard')).toBeInTheDocument()
    expect(screen.getByText('€25.00')).toBeInTheDocument()
    expect(screen.getByText('€40.00')).toBeInTheDocument()
  })

  it('says when tickets are not on sale yet', () => {
    render(<EventDetails event={{ ...sampleEvents[0]!, ticketTypes: [] }} />)
    expect(screen.getByText('Tickets are not on sale yet.')).toBeInTheDocument()
  })
})
