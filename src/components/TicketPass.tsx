import type { Order } from '../data/types'
import { formatEventDate } from '../lib/format'
import { OrderLines } from './OrderLines'
import { QrCode } from './QrCode'

export interface TicketPassProps {
  order: Order
  /** The QR code of the order number (see `qrModules`). */
  qrRows: readonly string[]
}

/** The ticket to show at the entrance: the order number as a QR code and as text, and what it is for. */
export function TicketPass({ order, qrRows }: TicketPassProps) {
  const { event } = order
  return (
    <article className="ticket-pass">
      <a className="back-link" href="/tickets">
        ← My tickets
      </a>
      <div className="order-card ticket-pass__card">
        <h1>{event.name}</h1>
        <p className="muted">
          <time dateTime={event.startsAt}>{formatEventDate(event.startsAt, event.timeZone)}</time>
          <br />
          {event.venue.name}, {event.venue.city}
          <br />
          {event.venue.address}
        </p>

        <div className="ticket-pass__code">
          <QrCode rows={qrRows} label={`QR code of order ${order.id}`} />
          <p className="order-number">{order.id}</p>
          {order.checkedInAt ? (
            <p className="ticket-pass__used">
              Checked in on <time dateTime={order.checkedInAt}>{formatEventDate(order.checkedInAt, event.timeZone)}</time>
            </p>
          ) : (
            <p className="muted">Show this code at the entrance.</p>
          )}
        </div>

        <OrderLines lines={order.lines} currency={event.currency} totalLabel="Total paid" totalCents={order.totalCents} discount={order.discount} />
        <p className="muted">
          Tickets for {order.buyer.name} ({order.buyer.email})
        </p>
      </div>
      <a href={`/events/${encodeURIComponent(event.id)}`}>About the event</a>
    </article>
  )
}
