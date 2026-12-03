import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react'
import { isValidTimeZone } from '../lib/time.ts'
import { describeTimeZones, findTimeZone, searchTimeZones, type TimeZoneOption } from '../organizer/timeZones.ts'

interface TimeZonePickerProps {
  id: string
  /** The form field that carries the chosen zone's ID. */
  name: string
  'aria-invalid'?: true
  'aria-describedby'?: string
  /** The zone IDs to offer. */
  timeZones: string[]
  /** The zone ID chosen to start with, or empty. */
  defaultValue: string
  /** The event's start ("YYYY-MM-DDTHH:mm"), to show each zone's UTC offset on that day; today when empty. */
  at?: string
  /** When nothing is chosen to start with, choose the browser's own zone. */
  suggestBrowserZone?: boolean
}

/**
 * A text box that searches the time zones by city, region, older name or UTC offset, and a list to pick from.
 * The chosen zone's ID is sent in a hidden field.
 */
export function TimeZonePicker({ id, name, timeZones, defaultValue, at = '', suggestBrowserZone = false, ...aria }: TimeZonePickerProps) {
  const options = useMemo(() => {
    const date = new Date(`${at}Z`)
    const listed = describeTimeZones(timeZones, date)
    // An event may be in a zone the list lacks; it stays choosable.
    if (!defaultValue || findTimeZone(listed, defaultValue) || !isValidTimeZone(defaultValue)) return listed
    return describeTimeZones([...timeZones, defaultValue], date)
  }, [timeZones, defaultValue, at])

  const [value, setValue] = useState(defaultValue)
  /** What is being typed; null while the box shows the chosen zone. */
  const [query, setQuery] = useState<string | null>(null)
  const [open, setOpen] = useState(false)
  const [active, setActive] = useState(0)
  const listRef = useRef<HTMLUListElement>(null)

  const selected = findTimeZone(options, value)
  const matches = useMemo(() => searchTimeZones(options, query ?? ''), [options, query])

  useEffect(() => {
    if (!suggestBrowserZone || defaultValue) return
    const own = findTimeZone(options, Intl.DateTimeFormat().resolvedOptions().timeZone)
    if (own) setValue((current) => current || own.id)
  }, []) // only when the form opens

  useEffect(() => {
    if (open) listRef.current?.querySelector('[aria-selected="true"]')?.scrollIntoView?.({ block: 'nearest' })
  }, [open, active, matches])

  const show = () => {
    if (open) return
    setOpen(true)
    setActive(Math.max(0, selected ? matches.indexOf(selected) : 0))
  }
  const close = () => {
    setOpen(false)
    setQuery(null)
  }
  const choose = (option: TimeZoneOption) => {
    setValue(option.id)
    close()
  }
  /** Leaving the box: an emptied box clears the choice, an unmistakable entry is chosen, anything else is dropped. */
  const leave = () => {
    const typed = query?.trim().toLowerCase()
    const first = matches[0]
    if (typed === '') setValue('')
    else if (typed !== undefined && first && (matches.length === 1 || first.city.toLowerCase() === typed)) setValue(first.id)
    close()
  }

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault()
      if (!open) return show()
      const step = event.key === 'ArrowDown' ? 1 : -1
      setActive((current) => Math.min(Math.max(current + step, 0), matches.length - 1))
    } else if (event.key === 'Enter' && open) {
      event.preventDefault() // choose, don't submit the form
      const option = matches[active]
      if (option) choose(option)
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      close()
    }
  }

  const listId = `${id}-list`
  return (
    <div className="zone-picker">
      {/* The event keeps the ID it has when that is another name for the chosen zone. */}
      <input type="hidden" name={name} value={selected ? value : ''} />
      <input
        {...aria}
        id={id}
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && matches[active] ? `${id}-option-${active}` : undefined}
        autoComplete="off"
        spellCheck={false}
        placeholder="Search by city, e.g. Berlin"
        value={query ?? selected?.label ?? ''}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
          setActive(0)
        }}
        onFocus={(e) => e.target.select()}
        onClick={show}
        onBlur={leave}
        onKeyDown={onKeyDown}
      />
      <ul ref={listRef} id={listId} role="listbox" aria-label="Time zones" className="zone-picker__list" hidden={!open || matches.length === 0}>
        {open &&
          matches.map((option, index) => (
            <li
              key={option.id}
              id={`${id}-option-${index}`}
              role="option"
              aria-selected={index === active}
              className={option === selected ? 'zone-picker__option zone-picker__option--chosen' : 'zone-picker__option'}
              // Keep the focus in the box, so the click chooses instead of first leaving the box.
              onMouseDown={(e) => e.preventDefault()}
              onMouseMove={() => setActive(index)}
              onClick={() => choose(option)}
            >
              <span className="zone-picker__city">{option.city}</span>
              <span className="zone-picker__region">{option.region}</span>
              <span className="zone-picker__offset">{option.offset}</span>
            </li>
          ))}
      </ul>
      {open && matches.length === 0 && (
        <p className="zone-picker__list zone-picker__empty" role="status">
          No time zone matches “{query?.trim()}”. Try the nearest large city, or an offset like UTC+2.
        </p>
      )}
    </div>
  )
}
