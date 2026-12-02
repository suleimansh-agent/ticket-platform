import type { SeatMap, TicketType } from '../data/types'
import { formatPrice } from '../lib/format'
import { seatLabel } from '../lib/seats'

export interface SeatPickerProps {
  seatMap: SeatMap
  ticketTypes: readonly TicketType[]
  currency: string
  takenSeatIds: readonly string[]
  selectedSeatIds: readonly string[]
  /** Called when a free seat is clicked, to select or deselect it. */
  onToggle: (seatId: string) => void
}

/** How many ticket type colors the styles define (`.seat--type-0` …). */
const TYPE_COLORS = 4

/**
 * The venue's seats as buttons, row by row, with the stage on top. Free seats show their number in their ticket type's
 * color, selected seats are filled with a check mark, taken seats are grey with a cross and can't be pressed.
 */
export function SeatPicker({ seatMap, ticketTypes, currency, takenSeatIds, selectedSeatIds, onToggle }: SeatPickerProps) {
  const taken = new Set(takenSeatIds)
  const selected = new Set(selectedSeatIds)
  const typeIndex = new Map(ticketTypes.map((t, i) => [t.id, i]))
  const types = new Map(ticketTypes.map((t) => [t.id, t]))

  return (
    <div className="seat-picker">
      <ul className="seat-legend" aria-label="Legend">
        {ticketTypes.map((t, i) => (
          <li key={t.id}>
            <span className={`seat seat--sample seat--type-${i % TYPE_COLORS}`} aria-hidden="true" />
            {t.name} <strong>{formatPrice(t.priceCents, currency)}</strong>
          </li>
        ))}
        <li>
          <span className="seat seat--sample seat--selected" aria-hidden="true">
            ✓
          </span>
          Your pick
        </li>
        <li>
          <span className="seat seat--sample seat--taken" aria-hidden="true">
            ×
          </span>
          Taken
        </li>
      </ul>

      <div className="seat-map" role="group" aria-label="Seat map">
        <div className="seat-map__stage" aria-hidden="true">
          Stage
        </div>
        {seatMap.sections.map((section) => (
          <section key={section.id} className="seat-section" aria-label={section.name}>
            <h3 className="seat-section__name">{section.name}</h3>
            {section.rows.map((row) => (
              <div key={row.label} className="seat-row">
                <span className="seat-row__label" aria-hidden="true">
                  {row.label}
                </span>
                <div className="seat-row__seats">
                  {row.seats.map((seat) => {
                    const ticketType = types.get(seat.ticketTypeId)
                    const isTaken = taken.has(seat.id) || !ticketType
                    const isSelected = !isTaken && selected.has(seat.id)
                    const state = isTaken ? 'taken' : isSelected ? 'selected' : 'free'
                    const label = [
                      seatLabel({ seat, section, row }),
                      ticketType && `${ticketType.name}, ${formatPrice(ticketType.priceCents, currency)}`,
                      state,
                    ]
                      .filter(Boolean)
                      .join(', ')
                    const classes = [
                      'seat',
                      `seat--type-${(typeIndex.get(seat.ticketTypeId) ?? 0) % TYPE_COLORS}`,
                      isTaken && 'seat--taken',
                      isSelected && 'seat--selected',
                    ]
                    return (
                      <button
                        key={seat.id}
                        type="button"
                        className={classes.filter(Boolean).join(' ')}
                        aria-label={label}
                        title={label}
                        aria-pressed={isTaken ? undefined : isSelected}
                        disabled={isTaken}
                        onClick={() => onToggle(seat.id)}
                      >
                        {isTaken ? '×' : isSelected ? '✓' : seat.number}
                      </button>
                    )
                  })}
                </div>
                <span className="seat-row__label" aria-hidden="true">
                  {row.label}
                </span>
              </div>
            ))}
          </section>
        ))}
      </div>
    </div>
  )
}
