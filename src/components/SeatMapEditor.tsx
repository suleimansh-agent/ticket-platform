import { useState } from 'react'
import type { FormErrors } from '../organizer/forms.ts'
import { emptySeatBlock, MAX_SEAT_BLOCKS, type SeatBlockValues } from '../organizer/seatMapForm.ts'
import { Field } from './FormField'

interface SeatMapEditorProps {
  seated: boolean
  onSeatedChange: (seated: boolean) => void
  blocks: SeatBlockValues[]
  errors: FormErrors
  /** The ticket type names currently in the form, suggested for each block. */
  ticketTypeNames: string[]
}

interface BlockRow extends SeatBlockValues {
  key: number
  /** The block's position when the form was submitted, to show the server's errors next to it. */
  errorIndex: number | null
}

/**
 * The "Seat map" part of the event form: a checkbox for venues with numbered seats and, when it's on, the blocks of
 * rows that make up the map (sent as repeated seatSection / seatRows / seatCount / seatTicketType fields).
 */
export function SeatMapEditor({ seated, onSeatedChange, blocks, errors, ticketTypeNames }: SeatMapEditorProps) {
  const [rows, setRows] = useState<BlockRow[]>(() =>
    (blocks.length > 0 ? blocks : [emptySeatBlock()]).map((b, i) => ({ ...b, key: i, errorIndex: blocks.length > 0 ? i : null })),
  )
  const addRow = () =>
    setRows((current) => [...current, { ...emptySeatBlock(), key: Math.max(-1, ...current.map((r) => r.key)) + 1, errorIndex: null }])
  const removeRow = (key: number) => setRows((current) => current.filter((r) => r.key !== key))
  const listId = 'seat-ticket-types'

  return (
    <fieldset>
      <legend>Seat map</legend>
      <div className={errors.seated ? 'field field--error' : 'field'}>
        <label className="checkbox">
          <input
            type="checkbox"
            name="seated"
            checked={seated}
            onChange={(e) => onSeatedChange(e.target.checked)}
            aria-describedby={errors.seated ? 'field-seated-error' : 'field-seated-hint'}
          />
          This venue has numbered seats
        </label>
        <p id="field-seated-hint" className="field__hint">
          Buyers then pick their seats on a map. Each block below is some rows of a section, all with the same number of
          seats and ticket type; seats are numbered from 1. How many tickets of each type are for sale comes from the
          seats.
        </p>
        {errors.seated && (
          <p id="field-seated-error" className="field__error">
            {errors.seated}
          </p>
        )}
      </div>

      {/* Kept in the page while unticked, so typed blocks survive; the server ignores them then. */}
      <div hidden={!seated}>
        {errors.seatBlocks && <p className="field__error">{errors.seatBlocks}</p>}
        <datalist id={listId}>
          {ticketTypeNames.filter(Boolean).map((name) => (
            <option key={name} value={name} />
          ))}
        </datalist>
        {/* The column headings, once; each row's inputs keep their own (visually hidden) labels for screen readers. */}
        <div className="ticket-editor__head seat-editor__head" aria-hidden="true">
          <span>Section</span>
          <span>Rows</span>
          <span>Seats per row</span>
          <span>Ticket type</span>
          <span />
        </div>
        <ol className="ticket-editor">
          {rows.map((row, position) => {
            const error = (field: string) => (row.errorIndex === null ? undefined : errors[`seatBlocks.${row.errorIndex}.${field}`])
            return (
              <li key={row.key} className="ticket-editor__row seat-editor__row">
                <Field label="Section" name={`seatSection-${row.key}`} error={error('section')}>
                  {(p) => <input {...p} name="seatSection" defaultValue={row.section} maxLength={60} placeholder="e.g. Stalls" />}
                </Field>
                <Field label="Rows" name={`seatRows-${row.key}`} error={error('rows')}>
                  {(p) => <input {...p} name="seatRows" defaultValue={row.rows} placeholder="A-C" className="input--short" />}
                </Field>
                <Field label="Seats per row" name={`seatCount-${row.key}`} error={error('seats')}>
                  {(p) => <input {...p} name="seatCount" defaultValue={row.seats} inputMode="numeric" placeholder="12" className="input--short" />}
                </Field>
                <Field label="Ticket type" name={`seatTicketType-${row.key}`} error={error('ticketType')}>
                  {(p) => <input {...p} name="seatTicketType" defaultValue={row.ticketType} list={listId} placeholder="e.g. Standard" />}
                </Field>
                <button
                  type="button"
                  className="link-button ticket-editor__remove"
                  onClick={() => removeRow(row.key)}
                  disabled={rows.length === 1}
                  aria-label={`Remove seat block ${position + 1}`}
                >
                  Remove
                </button>
              </li>
            )
          })}
        </ol>
        <button type="button" className="button button--secondary" onClick={addRow} disabled={rows.length >= MAX_SEAT_BLOCKS}>
          Add seat block
        </button>
      </div>
    </fieldset>
  )
}
