import { render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { SiteFooter } from './SiteFooter'

describe('SiteFooter', () => {
  it('shows the given year', () => {
    render(<SiteFooter now={new Date(2031, 5, 1)} />)
    expect(screen.getByText('© 2031 Tixly')).toBeInTheDocument()
  })

  it('shows the current year by default', () => {
    render(<SiteFooter />)
    expect(screen.getByText(`© ${new Date().getFullYear()} Tixly`)).toBeInTheDocument()
  })

  it('links to the events list', () => {
    render(<SiteFooter />)
    expect(screen.getByRole('link', { name: 'All events' })).toHaveAttribute('href', '/')
  })
})
