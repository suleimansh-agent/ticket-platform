import type { EventSummary } from '../data/types'
import { formatEventDate, formatPrice } from '../lib/format'

export function EventList({ events }: { events: EventSummary[] }) {
  if (events.length === 0) return <p className="empty">No upcoming events yet.</p>
  return (
    <ul className="event-grid">
      {events.map((event) => (
        <li key={event.id}>
          <EventCard event={event} />
        </li>
      ))}
    </ul>
  )
}

export function EventCard({ event }: { event: EventSummary }) {
  return (
    <a className="event-card" href={`/events/${encodeURIComponent(event.id)}`}>
      <time className="event-card__date" dateTime={event.startsAt}>
        {formatEventDate(event.startsAt, event.timeZone)}
      </time>
      <h2 className="event-card__name">{event.name}</h2>
      <p className="event-card__place">
        {event.venue.name}, {event.venue.city}
      </p>
      <p className="event-card__price">
        {event.soldOut
          ? 'Sold out'
          : event.priceFromCents === null
            ? 'Tickets soon'
            : `From ${formatPrice(event.priceFromCents, event.currency)}`}
      </p>
    </a>
  )
}
