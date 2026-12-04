import { formatEventDate } from '../lib/format'
import { TicketPurchase, type TicketPurchaseProps } from './TicketPurchase'

export type EventDetailsProps = TicketPurchaseProps

export function EventDetails({ event, placeOrder, checkDiscount, onOrderPlaced }: EventDetailsProps) {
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
        {/* Keyed by event so moving between event pages starts a fresh selection. */}
        <TicketPurchase
          key={event.id}
          event={event}
          placeOrder={placeOrder}
          checkDiscount={checkDiscount}
          onOrderPlaced={onOrderPlaced}
        />
      </section>
    </article>
  )
}
