import type { Order } from '../data/types'
import { formatDate, formatEventDate } from '../lib/format'
import { Field } from './FormField'
import { OrderLines } from './OrderLines'

export interface MyTicketsProps {
  /** The email typed in, shown again in the field. */
  email: string
  error?: string
  /** The orders found for `email`, newest first; null before a search. */
  orders: readonly Order[] | null
}

/** "My tickets": the buyer types the email they bought with and sees those orders. */
export function MyTickets({ email, error, orders }: MyTicketsProps) {
  return (
    <section className="my-tickets">
      <h1>My tickets</h1>
      <p className="muted">Type the email address you bought your tickets with to see your orders.</p>
      <form method="post" action="/tickets" className="form my-tickets__form" noValidate>
        <Field label="Email" name="email" error={error}>
          {(p) => <input {...p} type="email" autoComplete="email" defaultValue={email} required />}
        </Field>
        <button type="submit" className="button">
          Find my tickets
        </button>
      </form>

      {orders !== null &&
        (orders.length === 0 ? (
          <p className="empty" role="status">
            We found no orders for {email}. Check the spelling, or try the email you entered when buying.
          </p>
        ) : (
          <>
            <h2 className="my-tickets__count" role="status">
              {orders.length === 1 ? '1 order' : `${orders.length} orders`} for {email}
            </h2>
            <ul className="my-tickets__list">
              {orders.map((order) => (
                <li key={order.id}>
                  <OrderSummary order={order} />
                </li>
              ))}
            </ul>
          </>
        ))}
    </section>
  )
}

function OrderSummary({ order }: { order: Order }) {
  const { event } = order
  const headingId = `order-${order.id}`
  return (
    <article className="order-card my-tickets__order" aria-labelledby={headingId}>
      <div className="my-tickets__order-head">
        <div>
          <h3 id={headingId}>{event.name}</h3>
          <p className="muted">
            <time dateTime={event.startsAt}>{formatEventDate(event.startsAt, event.timeZone)}</time> · {event.venue.name},{' '}
            {event.venue.city}
          </p>
        </div>
        <a className="button" href={`/tickets/${encodeURIComponent(order.id)}`}>
          Show ticket<span className="visually-hidden"> {order.id}</span>
        </a>
      </div>
      <OrderLines lines={order.lines} currency={event.currency} totalLabel="Total" totalCents={order.totalCents} discount={order.discount} />
      <p className="muted my-tickets__meta">
        Order <span className="order-number">{order.id}</span> · bought{' '}
        <time dateTime={order.createdAt}>{formatDate(order.createdAt, event.timeZone)}</time>
        {order.checkedInAt && <> · <strong className="my-tickets__used">checked in</strong></>}
      </p>
    </article>
  )
}
