import { useState } from 'react'
import { CURRENCIES, MAX_TICKET_TYPES, type EventFormValues, type TicketTypeValues } from '../organizer/eventForm.ts'
import type { FormErrors } from '../organizer/forms.ts'
import { Field, FormAlert } from './FormField'
import { SeatMapEditor } from './SeatMapEditor'
import { TimeZonePicker } from './TimeZonePicker'

interface EventFormProps {
  action: string
  values: EventFormValues
  errors: FormErrors
  timeZones: string[]
  submitLabel: string
  /** Ticket type id -> tickets sold so far (when editing), shown next to "How many". */
  sold?: Record<string, number>
}

interface TicketRow extends TicketTypeValues {
  key: number
  /** The row's position when the form was submitted, to show the server's errors next to it. */
  errorIndex: number | null
}

export function EventForm({ action, values, errors, timeZones, submitLabel, sold = {} }: EventFormProps) {
  const [rows, setRows] = useState<TicketRow[]>(() => {
    const initial = values.ticketTypes.length > 0 ? values.ticketTypes : [{ id: '', name: '', price: '', quantity: '' }]
    return initial.map((t, i) => ({ ...t, key: i, errorIndex: i }))
  })
  const addRow = () =>
    setRows((current) => [...current, { id: '', name: '', price: '', quantity: '', key: Math.max(-1, ...current.map((r) => r.key)) + 1, errorIndex: null }])
  const removeRow = (key: number) => setRows((current) => current.filter((r) => r.key !== key))
  const [seated, setSeated] = useState(values.seated)
  const [startsAt, setStartsAt] = useState(values.startsAt)
  const renameRow = (key: number, name: string) => setRows((current) => current.map((r) => (r.key === key ? { ...r, name } : r)))

  return (
    <form method="post" action={action} className="form" noValidate>
      <FormAlert errors={errors} />

      <fieldset>
        <legend>About the event</legend>
        <Field label="Name" name="name" error={errors.name}>
          {(p) => <input {...p} defaultValue={values.name} maxLength={120} required />}
        </Field>
        <Field label="Description" name="description" error={errors.description}>
          {(p) => <textarea {...p} defaultValue={values.description} rows={6} maxLength={5000} required />}
        </Field>
        <div className="field-row">
          <Field label="Starts at" name="startsAt" error={errors.startsAt} hint="Local time at the venue.">
            {(p) => <input {...p} type="datetime-local" defaultValue={values.startsAt} onChange={(e) => setStartsAt(e.target.value)} required />}
          </Field>
          <Field label="Time zone" name="timeZone" error={errors.timeZone} hint="Where the venue is. Type a city to search.">
            {(p) => (
              <TimeZonePicker
                {...p}
                timeZones={timeZones}
                defaultValue={values.timeZone}
                at={startsAt}
                // A new form starts on the organizer's own zone; one sent back with errors keeps what was sent.
                suggestBrowserZone={Object.keys(errors).length === 0}
              />
            )}
          </Field>
        </div>
      </fieldset>

      <fieldset>
        <legend>Venue</legend>
        <div className="field-row">
          <Field label="Venue name" name="venueName" error={errors.venueName}>
            {(p) => <input {...p} defaultValue={values.venueName} maxLength={200} required />}
          </Field>
          <Field label="City" name="venueCity" error={errors.venueCity}>
            {(p) => <input {...p} defaultValue={values.venueCity} maxLength={200} required />}
          </Field>
        </div>
        <Field label="Address" name="venueAddress" error={errors.venueAddress}>
          {(p) => <input {...p} defaultValue={values.venueAddress} maxLength={200} required />}
        </Field>
      </fieldset>

      <fieldset>
        <legend>Tickets</legend>
        <p className="field__hint">
          For each ticket type: its name, its price, and how many are for sale in total
          {seated && ' (with a seat map, its seats set how many)'}.
        </p>
        <Field label="Currency" name="currency" error={errors.currency}>
          {(p) => (
            <select {...p} defaultValue={values.currency} className="input--short">
              {CURRENCIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          )}
        </Field>
        {errors.ticketTypes && <p className="field__error">{errors.ticketTypes}</p>}
        {/* The column headings, once; each row's inputs keep their own (visually hidden) labels for screen readers. */}
        <div className="ticket-editor__head" aria-hidden="true">
          <span>Ticket name</span>
          <span>Price</span>
          <span hidden={seated}>How many</span>
          <span />
        </div>
        <ol className="ticket-editor">
          {rows.map((row, position) => {
            const nameError = row.errorIndex === null ? undefined : errors[`ticketTypes.${row.errorIndex}.name`]
            const priceError = row.errorIndex === null ? undefined : errors[`ticketTypes.${row.errorIndex}.price`]
            const quantityError = row.errorIndex === null ? undefined : errors[`ticketTypes.${row.errorIndex}.quantity`]
            const soldSoFar = row.id ? (sold[row.id] ?? 0) : 0
            return (
              <li key={row.key} className="ticket-editor__row">
                <input type="hidden" name="ticketId" value={row.id} />
                <Field label="Ticket name" name={`ticketName-${row.key}`} error={nameError}>
                  {(p) => <input {...p} name="ticketName" defaultValue={row.name} maxLength={80} placeholder="e.g. Standard" onChange={(e) => renameRow(row.key, e.target.value)} />}
                </Field>
                <Field label="Price" name={`ticketPrice-${row.key}`} error={priceError}>
                  {(p) => <input {...p} name="ticketPrice" defaultValue={row.price} inputMode="decimal" placeholder="25.00" className="input--short" />}
                </Field>
                {/* With a seat map the seats set how many; the field stays (hidden) so the rows' fields line up. */}
                <Field
                  hidden={seated}
                  label="How many"
                  name={`ticketQuantity-${row.key}`}
                  error={quantityError}
                  hint={soldSoFar > 0 ? `${soldSoFar} sold` : undefined}
                >
                  {(p) => (
                    <input {...p} name="ticketQuantity" defaultValue={row.quantity} inputMode="numeric" placeholder="100" className="input--short" />
                  )}
                </Field>
                <button
                  type="button"
                  className="link-button ticket-editor__remove"
                  onClick={() => removeRow(row.key)}
                  disabled={rows.length === 1}
                  aria-label={`Remove ticket type ${position + 1}`}
                >
                  Remove
                </button>
              </li>
            )
          })}
        </ol>
        <button type="button" className="button button--secondary" onClick={addRow} disabled={rows.length >= MAX_TICKET_TYPES}>
          Add ticket type
        </button>
      </fieldset>

      <SeatMapEditor
        seated={seated}
        onSeatedChange={setSeated}
        blocks={values.seatBlocks}
        errors={errors}
        ticketTypeNames={rows.map((r) => r.name.trim())}
      />

      <div className="form__actions">
        <button type="submit" className="button">
          {submitLabel}
        </button>
        <a href="/organizer">Cancel</a>
      </div>
    </form>
  )
}
