import type { Event } from '../data/types'
import { formatEventDate, formatPrice } from '../lib/format'

export function EventDetails({ event }: { event: Event }) {
  return (
    <article className="event-details">
      <a className="back-link" href="/">
        ← All events
      </a>
      <h1>{event.name}</h1>
      <dl className="event-facts">
        <div>
          <dt>When</dt>
          <dd>
            <time dateTime={event.startsAt}>{formatEventDate(event.startsAt, event.timeZone)}</time>
          </dd>
        </div>
        <div>
          <dt>Where</dt>
          <dd>
            {event.venue.name}, {event.venue.city}
            <br />
            <span className="muted">{event.venue.address}</span>
          </dd>
        </div>
      </dl>
      <p className="event-description">{event.description}</p>

      <section aria-labelledby="tickets-heading">
        <h2 id="tickets-heading">Tickets</h2>
        {event.ticketTypes.length === 0 ? (
          <p className="muted">Tickets are not on sale yet.</p>
        ) : (
          <ul className="ticket-list">
            {event.ticketTypes.map((ticket) => (
              <li key={ticket.id} className="ticket-row">
                <span>{ticket.name}</span>
                <span className="ticket-row__price">{formatPrice(ticket.priceCents, event.currency)}</span>
                <button type="button" className="button" disabled title="Checkout is coming soon">
                  Buy
                </button>
              </li>
            ))}
          </ul>
        )}
      </section>
    </article>
  )
}
