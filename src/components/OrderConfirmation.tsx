import type { Order } from '../data/types'
import { formatEventDate, formatPrice } from '../lib/format'

export function OrderConfirmation({ order }: { order: Order }) {
  const { event } = order
  return (
    <article className="order-confirmation">
      <p className="order-confirmation__badge">Order confirmed</p>
      <h1>Thank you, {order.buyer.name}!</h1>
      <p>
        Your order number is <strong className="order-number">{order.id}</strong>. Keep it for your records.
      </p>

      <section className="order-card" aria-labelledby="order-event-heading">
        <h2 id="order-event-heading">
          <a href={`/events/${encodeURIComponent(event.id)}`}>{event.name}</a>
        </h2>
        <p className="muted">
          <time dateTime={event.startsAt}>{formatEventDate(event.startsAt, event.timeZone)}</time> ·{' '}
          {event.venue.name}, {event.venue.city}
        </p>
        <ul className="order-lines">
          {order.lines.map((line) => (
            <li key={line.ticketTypeId}>
              <span>
                {line.quantity} × {line.name}
              </span>
              <span>{formatPrice(line.unitPriceCents * line.quantity, event.currency)}</span>
            </li>
          ))}
          <li className="order-lines__total">
            <span>Total paid</span>
            <span>{formatPrice(order.totalCents, event.currency)}</span>
          </li>
        </ul>
        <p className="muted">
          Tickets for {order.buyer.name} ({order.buyer.email})
        </p>
      </section>

      <a className="button" href="/">
        Browse more events
      </a>
    </article>
  )
}
