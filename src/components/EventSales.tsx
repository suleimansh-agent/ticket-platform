import { useState } from 'react'
import { formatDateTime, formatEventDate, formatPrice } from '../lib/format'
import { searchOrders, type SalesReport } from '../organizer/sales.ts'

export interface EventSalesProps {
  event: { id: string; name: string; startsAt: string; timeZone: string; venueName: string; currency: string }
  report: SalesReport
  /** The search the page was loaded with (?q=). */
  initialQuery?: string
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

/** The organizer's Sales page for one event: totals, sales per ticket type and the orders, searchable and downloadable. */
export function EventSales({ event, report, initialQuery = '' }: EventSalesProps) {
  const [query, setQuery] = useState(initialQuery)
  const { totals } = report
  const price = (cents: number) => formatPrice(cents, event.currency)
  const shown = searchOrders(report.orders, query)
  const eventPath = `/organizer/events/${encodeURIComponent(event.id)}`
  // The downloads follow the search, like the table.
  const search = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : ''

  return (
    <section className="sales">
      <a className="back-link" href="/organizer">
        ← Your events
      </a>
      <div className="page-heading">
        <div>
          <h1>Sales: {event.name}</h1>
          <p className="muted">
            <time dateTime={event.startsAt}>{formatEventDate(event.startsAt, event.timeZone)}</time> · {event.venueName}
          </p>
        </div>
        <div className="page-heading__actions">
          <a className="button button--secondary" href={`${eventPath}/discounts`}>
            Discount codes
          </a>
          <a className="button button--secondary" href={`${eventPath}/check-in`}>
            Check in tickets
          </a>
        </div>
      </div>

      <dl className="sales-stats">
        <div className="sales-stat">
          <dt>Tickets sold</dt>
          <dd className="sales-stat__value">{totals.sold}</dd>
          <dd className="sales-stat__note">of {totals.sold + totals.left} for sale</dd>
        </div>
        <div className="sales-stat">
          <dt>Revenue</dt>
          <dd className="sales-stat__value">{price(totals.revenueCents)}</dd>
          <dd className="sales-stat__note">from {plural(totals.orders, 'order', 'orders')}</dd>
        </div>
        <div className="sales-stat">
          <dt>Tickets left</dt>
          <dd className="sales-stat__value">{totals.left}</dd>
          <dd className="sales-stat__note">{totals.left === 0 && report.ticketTypes.length > 0 ? 'Sold out' : 'still for sale'}</dd>
        </div>
        <div className="sales-stat">
          <dt>Checked in</dt>
          <dd className="sales-stat__value">
            {totals.checkedInOrders} of {plural(totals.orders, 'order', 'orders')}
          </dd>
          <dd className="sales-stat__note">{plural(totals.checkedInTickets, 'ticket', 'tickets')} let in</dd>
        </div>
      </dl>

      <h2 className="sales__heading">By ticket type</h2>
      <div className="table-scroll" role="region" aria-label="Sales by ticket type" tabIndex={0}>
        <table className="data-table">
          <thead>
            <tr>
              <th scope="col">Ticket type</th>
              <th scope="col" className="num">
                Price
              </th>
              <th scope="col" className="num">
                Sold
              </th>
              <th scope="col" className="num">
                Revenue
              </th>
              <th scope="col" className="num">
                Left
              </th>
            </tr>
          </thead>
          <tbody>
            {report.ticketTypes.map((t) => (
              <tr key={t.ticketTypeId}>
                <th scope="row">{t.name}</th>
                <td className="num">{price(t.priceCents)}</td>
                <td className="num">{t.sold}</td>
                <td className="num">{price(t.revenueCents)}</td>
                <td className="num">{t.left ?? <span className="muted">No longer sold</span>}</td>
              </tr>
            ))}
            {totals.discountCents > 0 && (
              <tr>
                <th scope="row">Discount codes</th>
                <td />
                <td />
                <td className="num">−{price(totals.discountCents)}</td>
                <td />
              </tr>
            )}
          </tbody>
          <tfoot>
            <tr>
              <th scope="row">Total</th>
              <td />
              <td className="num">{totals.sold}</td>
              <td className="num">{price(totals.revenueCents)}</td>
              <td className="num">{totals.left}</td>
            </tr>
          </tfoot>
        </table>
      </div>

      <h2 className="sales__heading" id="orders-heading">
        Orders
      </h2>
      {report.orders.length === 0 ? (
        <p className="empty">No orders yet.</p>
      ) : (
        <>
          <div className="sales__toolbar">
            {/* Filters as you type; without JavaScript, Enter reloads the page with ?q=. */}
            <form method="get" action={`${eventPath}/sales`} role="search" className="sales__search" onSubmit={(e) => e.preventDefault()}>
              <label htmlFor="sales-search">Search by name or email</label>
              <input
                id="sales-search"
                type="search"
                name="q"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="e.g. Ada or @example.com"
                autoComplete="off"
                spellCheck={false}
              />
            </form>
            <div className="sales__downloads">
              <a className="button button--secondary" href={`${eventPath}/sales.csv${search}`} download>
                Download orders (CSV)
              </a>
              <a className="button button--secondary" href={`${eventPath}/attendees.csv${search}`} download>
                Download attendees (CSV)
              </a>
            </div>
          </div>
          <p className="sales__count" role="status">
            {query.trim()
              ? `${plural(shown.length, 'order', 'orders')} of ${report.orders.length} match “${query.trim()}”`
              : plural(report.orders.length, 'order', 'orders')}
          </p>
          {shown.length > 0 && (
            <div className="table-scroll" role="region" aria-labelledby="orders-heading" tabIndex={0}>
              <table className="data-table sales__orders">
                <thead>
                  <tr>
                    <th scope="col">Buyer</th>
                    <th scope="col">Email</th>
                    <th scope="col">Ticket type</th>
                    <th scope="col" className="num">
                      Quantity
                    </th>
                    <th scope="col" className="num">
                      Total
                    </th>
                    <th scope="col">Bought at</th>
                    <th scope="col">Checked in</th>
                  </tr>
                </thead>
                <tbody>
                  {shown.map((order) => (
                    <tr key={order.id}>
                      <th scope="row">
                        {order.buyerName}
                        <span className="sales__order-number">{order.id}</span>
                      </th>
                      <td>{order.buyerEmail}</td>
                      <td>
                        {order.lines.map((line, i) => (
                          <span key={line.ticketTypeId} className="sales__line">
                            {line.quantity} × {line.name}
                            {i < order.lines.length - 1 && <span className="visually-hidden">, </span>}
                          </span>
                        ))}
                      </td>
                      <td className="num">{order.quantity}</td>
                      <td className="num">
                        {price(order.totalCents)}
                        {order.discountCode && <span className="sales__discount-code">with {order.discountCode}</span>}
                      </td>
                      <td>
                        <time dateTime={order.createdAt}>{formatDateTime(order.createdAt, event.timeZone)}</time>
                      </td>
                      <td>
                        {order.checkedInAt ? (
                          <>
                            <span className="sales__checked-in">Yes</span>
                            <span className="visually-hidden">, </span>
                            <time className="sales__checked-in-at" dateTime={order.checkedInAt}>
                              {formatDateTime(order.checkedInAt, event.timeZone)}
                            </time>
                          </>
                        ) : (
                          <span className="muted">No</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </section>
  )
}
