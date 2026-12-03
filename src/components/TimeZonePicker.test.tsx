import { render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { emptyEventValues } from '../organizer/eventForm'
import { EventForm } from './EventForm'
import { TimeZonePicker } from './TimeZonePicker'

const ZONES = ['America/New_York', 'Asia/Calcutta', 'Asia/Tokyo', 'Europe/Berlin', 'Europe/Kiev', 'Europe/Paris', 'UTC']

function renderPicker(props: Partial<Parameters<typeof TimeZonePicker>[0]> = {}) {
  const { container } = render(
    <form>
      <label htmlFor="tz">Time zone</label>
      <TimeZonePicker id="tz" name="timeZone" timeZones={ZONES} defaultValue="" at="2027-01-15T20:00" {...props} />
      <label>
        Next <input />
      </label>
    </form>,
  )
  const box = screen.getByRole('combobox', { name: 'Time zone' })
  const sent = () => new FormData(container.querySelector('form')!).get('timeZone')
  const shown = () => screen.getAllByRole('option').map((o) => o.textContent)
  return { box, sent, shown }
}

const browserZone = (timeZone: string) =>
  vi.spyOn(Intl.DateTimeFormat.prototype, 'resolvedOptions').mockReturnValue({ timeZone } as Intl.ResolvedDateTimeFormatOptions)

afterEach(() => {
  vi.restoreAllMocks()
})

describe('TimeZonePicker', () => {
  it('starts empty with the list closed', () => {
    const { box, sent } = renderPicker()
    expect(box).toHaveValue('')
    expect(box).toHaveAttribute('aria-expanded', 'false')
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
    expect(sent()).toBe('')
  })

  it('shows the chosen zone by city and offset, and sends its ID', () => {
    const { box, sent } = renderPicker({ defaultValue: 'Europe/Berlin' })
    expect(box).toHaveValue('Berlin (UTC+1)')
    expect(sent()).toBe('Europe/Berlin')
  })

  it('shows the offset on the day the event starts', () => {
    const { box } = renderPicker({ defaultValue: 'Europe/Berlin', at: '2027-07-15T20:00' })
    expect(box).toHaveValue('Berlin (UTC+2)')
  })

  it('lists every zone on a click, west to east, with current names', async () => {
    const user = userEvent.setup()
    const { box, shown } = renderPicker()
    await user.click(box)
    expect(box).toHaveAttribute('aria-expanded', 'true')
    expect(shown()).toEqual(['New YorkAmericaUTC-5', 'UTCUTC+0', 'BerlinEuropeUTC+1', 'ParisEuropeUTC+1', 'KyivEuropeUTC+2', 'KolkataAsiaUTC+5:30', 'TokyoAsiaUTC+9'])
  })

  it('narrows the list while typing and chooses with a click', async () => {
    const user = userEvent.setup()
    const { box, sent, shown } = renderPicker()
    await user.type(box, 'par')
    expect(shown()).toEqual(['ParisEuropeUTC+1'])
    await user.click(screen.getByRole('option', { name: /Paris/ }))
    expect(box).toHaveValue('Paris (UTC+1)')
    expect(sent()).toBe('Europe/Paris')
    expect(screen.queryByRole('option')).not.toBeInTheDocument()
    expect(box).toHaveFocus()
  })

  it('finds a renamed zone by its old name and sends the ID the list has', async () => {
    const user = userEvent.setup()
    const { box, sent } = renderPicker()
    await user.type(box, 'calcutta{Enter}')
    expect(box).toHaveValue('Kolkata (UTC+5:30)')
    expect(sent()).toBe('Asia/Calcutta')
  })

  it('moves through the list with the arrow keys and chooses with Enter, without submitting the form', async () => {
    const user = userEvent.setup()
    const onSubmit = vi.fn((e: Event) => e.preventDefault())
    const { box, sent } = renderPicker()
    box.closest('form')!.addEventListener('submit', onSubmit)
    await user.type(box, 'utc+1')
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Berlin')
    await user.keyboard('{ArrowDown}')
    const active = screen.getByRole('option', { selected: true })
    expect(active).toHaveTextContent('Paris')
    expect(box).toHaveAttribute('aria-activedescendant', active.id)
    await user.keyboard('{ArrowDown}{ArrowDown}{ArrowUp}{ArrowUp}{ArrowUp}{Enter}')
    expect(box).toHaveValue('Berlin (UTC+1)')
    expect(sent()).toBe('Europe/Berlin')
    expect(onSubmit).not.toHaveBeenCalled()
  })

  it('opens on the chosen zone with the arrow key', async () => {
    const user = userEvent.setup()
    const { box } = renderPicker({ defaultValue: 'Asia/Tokyo' })
    await user.tab()
    expect(box).toHaveFocus()
    await user.keyboard('{ArrowDown}')
    expect(screen.getByRole('option', { selected: true })).toHaveTextContent('Tokyo')
  })

  it('keeps the chosen zone when Escape closes the list', async () => {
    const user = userEvent.setup()
    const { box, sent } = renderPicker({ defaultValue: 'Europe/Berlin' })
    await user.type(box, 'tok{Escape}')
    expect(box).toHaveValue('Berlin (UTC+1)')
    expect(box).toHaveAttribute('aria-expanded', 'false')
    expect(sent()).toBe('Europe/Berlin')
  })

  it('says so when nothing matches, and keeps the chosen zone on leaving', async () => {
    const user = userEvent.setup()
    const { box, sent } = renderPicker({ defaultValue: 'Europe/Berlin' })
    await user.type(box, 'atlantis')
    expect(screen.getByRole('status')).toHaveTextContent('No time zone matches “atlantis”')
    await user.tab()
    expect(box).toHaveValue('Berlin (UTC+1)')
    expect(sent()).toBe('Europe/Berlin')
  })

  it('chooses the only match, or the city typed in full, on leaving the box', async () => {
    const user = userEvent.setup()
    const { box, sent } = renderPicker({ defaultValue: 'Europe/Berlin' })
    await user.type(box, 'toky')
    await user.tab()
    expect(sent()).toBe('Asia/Tokyo')
    await user.type(box, 'utc')
    await user.tab()
    expect(box).toHaveValue('UTC')
    expect(sent()).toBe('UTC')
  })

  it('keeps the chosen zone on leaving the box when what was typed matches several zones', async () => {
    const user = userEvent.setup()
    const { box, sent } = renderPicker({ defaultValue: 'Asia/Tokyo' })
    await user.type(box, 'europe')
    await user.tab()
    expect(box).toHaveValue('Tokyo (UTC+9)')
    expect(sent()).toBe('Asia/Tokyo')
  })

  it('clears the choice when the box is emptied', async () => {
    const user = userEvent.setup()
    const { box, sent } = renderPicker({ defaultValue: 'Europe/Berlin' })
    await user.clear(box)
    await user.tab()
    expect(box).toHaveValue('')
    expect(sent()).toBe('')
  })

  it('keeps the ID an event already has when that is another name for a listed zone', () => {
    const { box, sent } = renderPicker({ defaultValue: 'Asia/Kolkata' })
    expect(box).toHaveValue('Kolkata (UTC+5:30)')
    expect(sent()).toBe('Asia/Kolkata')
  })

  it('offers a zone the list lacks when the event is in it', async () => {
    const user = userEvent.setup()
    const { box, sent, shown } = renderPicker({ defaultValue: 'Australia/Sydney' })
    expect(box).toHaveValue('Sydney (UTC+11)')
    expect(sent()).toBe('Australia/Sydney')
    await user.click(box)
    expect(shown()).toHaveLength(ZONES.length + 1)
  })

  it('shows nothing for an ID that is no time zone', () => {
    const { box, sent } = renderPicker({ defaultValue: 'Nowhere/Land' })
    expect(box).toHaveValue('')
    expect(sent()).toBe('')
  })

  it('starts on the browser’s zone when asked to, under the name the list has', () => {
    browserZone('Europe/Kyiv')
    const { box, sent } = renderPicker({ suggestBrowserZone: true })
    expect(box).toHaveValue('Kyiv (UTC+2)')
    expect(sent()).toBe('Europe/Kiev')
  })

  it('does not replace a zone that is already chosen with the browser’s', () => {
    browserZone('Europe/Paris')
    const { sent } = renderPicker({ suggestBrowserZone: true, defaultValue: 'Asia/Tokyo' })
    expect(sent()).toBe('Asia/Tokyo')
  })
})

describe('EventForm time zone', () => {
  const renderForm = (values = emptyEventValues(), errors = {}) =>
    render(<EventForm action="/x" values={values} errors={errors} timeZones={ZONES} submitLabel="Save" />)
  const zone = () => screen.getByRole('combobox', { name: 'Time zone' })

  it('starts a new event on the browser’s zone', () => {
    browserZone('Europe/Paris')
    renderForm()
    expect(zone()).toHaveValue('Paris (UTC+1)')
  })

  it('leaves the zone empty on a form sent back with errors', () => {
    browserZone('Europe/Paris')
    renderForm(emptyEventValues(), { timeZone: 'Choose the venue’s time zone.' })
    expect(zone()).toHaveValue('')
    expect(zone()).toHaveAccessibleDescription(/Choose the venue’s time zone\./)
    expect(zone()).toBeInvalid()
  })

  it('updates the offsets when the start date changes', async () => {
    const user = userEvent.setup()
    renderForm({ ...emptyEventValues(), startsAt: '2027-01-15T20:00', timeZone: 'Europe/Berlin' })
    expect(zone()).toHaveValue('Berlin (UTC+1)')
    const startsAt = screen.getByLabelText('Starts at')
    await user.clear(startsAt)
    await user.type(startsAt, '2027-07-15T20:00')
    expect(zone()).toHaveValue('Berlin (UTC+2)')
    await user.click(zone())
    expect(within(screen.getByRole('listbox')).getByRole('option', { name: /Paris/ })).toHaveTextContent('UTC+2')
  })
})
