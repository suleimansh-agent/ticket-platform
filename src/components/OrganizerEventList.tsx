import type { EventSummary } from '../data/types.ts'
import { formatEventDate, formatPrice } from '../lib/format'

export type OrganizerEventSummary = EventSummary & { sold: number; forSale: number }

/** The signed-in organizer's own events with sales so far, and links to edit and view each one. */
export function OrganizerEventList({ events }: { events: OrganizerEventSummary[] }) {
  if (events.length === 0) {
    return (
      <p className="empty">
        You have no events yet. <a href="/organizer/events/new">Add your first event</a>.
      </p>
    )
  }
  return (
    <ul className="organizer-events">
      {events.map((event) => (
        <li key={event.id} className="organizer-events__row">
          <div>
            <h2 className="organizer-events__name">{event.name}</h2>
            <p className="muted">
              <time dateTime={event.startsAt}>{formatEventDate(event.startsAt, event.timeZone)}</time> · {event.venue.name},{' '}
              {event.venue.city}
              {event.priceFromCents !== null && <> · from {formatPrice(event.priceFromCents, event.currency)}</>}
            </p>
            <p className="organizer-events__sales">
              {event.sold} of {event.forSale} tickets sold
            </p>
          </div>
          <div className="organizer-events__actions">
            <a className="button button--secondary button--small" href={`/organizer/events/${encodeURIComponent(event.id)}/edit`}>
              Edit<span className="visually-hidden"> {event.name}</span>
            </a>
            <a className="button button--secondary button--small" href={`/organizer/events/${encodeURIComponent(event.id)}/sales`}>
              Sales<span className="visually-hidden"> {event.name}</span>
            </a>
            <a className="button button--secondary button--small" href={`/organizer/events/${encodeURIComponent(event.id)}/discounts`}>
              Discounts<span className="visually-hidden"> {event.name}</span>
            </a>
            <a className="button button--secondary button--small" href={`/organizer/events/${encodeURIComponent(event.id)}/check-in`}>
              Check in<span className="visually-hidden"> {event.name}</span>
            </a>
            <a className="button button--secondary button--small" href={`/events/${encodeURIComponent(event.id)}`}>
              View<span className="visually-hidden"> {event.name}</span>
            </a>
          </div>
        </li>
      ))}
    </ul>
  )
}
