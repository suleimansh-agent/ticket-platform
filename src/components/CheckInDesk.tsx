import type { OrderLine } from '../data/types'
import { formatEventDate } from '../lib/format'
import type { CheckInOutcome } from '../orders/checkIn'
import { Field } from './FormField'

export interface CheckInDeskProps {
  event: { id: string; name: string; startsAt: string; timeZone: string; venueName: string }
  /** What happened to the code sent last, or null when none was. */
  outcome: CheckInOutcome | null
}

/** The organizer's check-in page for one event: type or paste an order number, see whether to let it in. */
export function CheckInDesk({ event, outcome }: CheckInDeskProps) {
  return (
    <section className="form-page check-in">
      <a className="back-link" href="/organizer">
        ← Your events
      </a>
      <h1>Check in: {event.name}</h1>
      <p className="muted">
        <time dateTime={event.startsAt}>{formatEventDate(event.startsAt, event.timeZone)}</time> · {event.venueName}
      </p>

      {outcome && <Outcome outcome={outcome} timeZone={event.timeZone} />}

      <form method="post" action={`/organizer/events/${encodeURIComponent(event.id)}/check-in`} className="form check-in__form" noValidate>
        <Field label="Order number" name="code" hint="Type or paste it, or scan the ticket's QR code with a scanner.">
          {(p) => (
            <input
              {...p}
              autoFocus
              autoComplete="off"
              autoCapitalize="characters"
              spellCheck={false}
              placeholder="TX-…"
              maxLength={100}
            />
          )}
        </Field>
        <button type="submit" className="button">
          Check in
        </button>
      </form>
    </section>
  )
}

function Outcome({ outcome, timeZone }: { outcome: CheckInOutcome; timeZone: string }) {
  switch (outcome.status) {
    case 'checked-in':
      return (
        <div className="check-in__result check-in__result--ok" role="status">
          <p className="check-in__headline">Checked in: {outcome.order.id}</p>
          <p>{outcome.order.buyerName}</p>
          <Tickets lines={outcome.order.lines} />
        </div>
      )
    case 'already-checked-in':
      return (
        <div className="check-in__result check-in__result--used" role="alert">
          <p className="check-in__headline">Already used: {outcome.order.id}</p>
          <p>
            Checked in on{' '}
            <time dateTime={outcome.order.checkedInAt}>{formatEventDate(outcome.order.checkedInAt, timeZone)}</time>.
          </p>
          <p>{outcome.order.buyerName}</p>
          <Tickets lines={outcome.order.lines} />
        </div>
      )
    case 'not-found':
      return (
        <div className="check-in__result check-in__result--error" role="alert">
          <p className="check-in__headline">No order “{outcome.code}”</p>
          <p>Check the order number and try again.</p>
        </div>
      )
    case 'other-event':
      return (
        <div className="check-in__result check-in__result--error" role="alert">
          <p className="check-in__headline">Not for this event: “{outcome.code}”</p>
          <p>This order is for a different event.</p>
        </div>
      )
    case 'invalid':
      return (
        <div className="check-in__result check-in__result--error" role="alert">
          {outcome.code ? (
            <>
              <p className="check-in__headline">“{outcome.code}” is not an order number</p>
              <p>Order numbers look like TX-7K3P9QAB.</p>
            </>
          ) : (
            <p className="check-in__headline">Type or paste an order number.</p>
          )}
        </div>
      )
  }
}

function Tickets({ lines }: { lines: readonly OrderLine[] }) {
  return (
    <ul className="check-in__tickets">
      {lines.map((line) => (
        <li key={line.ticketTypeId}>
          {line.quantity} × {line.name}
          {line.seats && line.seats.length > 0 && <span className="muted"> ({line.seats.map((s) => s.label).join('; ')})</span>}
        </li>
      ))}
    </ul>
  )
}
