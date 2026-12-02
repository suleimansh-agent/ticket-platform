import { type FormEvent, useId, useState } from 'react'
import type { Event, TicketType } from '../data/types'
import {
  type BuyerErrors,
  countTickets,
  maxSelectable,
  type PlaceOrderRequest,
  type PlaceOrderResult,
  type TicketSelection,
  totalCents,
  validateBuyer,
} from '../lib/checkout'
import { formatPrice } from '../lib/format'

export interface TicketPurchaseProps {
  event: Event
  /** Sends the order to the server. */
  placeOrder: (request: PlaceOrderRequest) => Promise<PlaceOrderResult>
  /** Called once the order is stored, e.g. to show the confirmation page. */
  onOrderPlaced: (orderId: string) => void | Promise<void>
}

type Step = 'select' | 'pay'

/**
 * Two steps: pick tickets and enter name and email, then a (fake) payment step that places the order.
 */
export function TicketPurchase({ event, placeOrder, onOrderPlaced }: TicketPurchaseProps) {
  const [ticketTypes, setTicketTypes] = useState<TicketType[]>(event.ticketTypes)
  const [selection, setSelection] = useState<TicketSelection>({})
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [step, setStep] = useState<Step>('select')
  const [buyerErrors, setBuyerErrors] = useState<BuyerErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [paying, setPaying] = useState(false)
  const ids = useId()

  if (ticketTypes.length === 0) return <p className="muted">Tickets are not on sale yet.</p>

  const ticketCount = countTickets(selection)
  const total = formatPrice(totalCents(ticketTypes, selection), event.currency)
  const allSoldOut = ticketTypes.every((t) => maxSelectable(t) === 0)

  function setQuantity(ticketTypeId: string, quantity: number) {
    setSelection((current) => ({ ...current, [ticketTypeId]: quantity }))
    setFormError(null)
  }

  function goToPayment(e: FormEvent) {
    e.preventDefault()
    const errors = validateBuyer({ name, email })
    setBuyerErrors(errors)
    if (ticketCount === 0) {
      setFormError('Choose at least one ticket.')
      return
    }
    if (errors.name || errors.email) return
    setFormError(null)
    setStep('pay')
  }

  async function pay() {
    setPaying(true)
    setFormError(null)
    try {
      const result = await placeOrder({ eventId: event.id, name, email, tickets: onlyPicked(selection) })
      if (result.ok) {
        await onOrderPlaced(result.orderId)
        return
      }
      if (result.ticketTypes) {
        // Someone else bought tickets meanwhile: show the new counts and let the buyer adjust.
        const updated = result.ticketTypes
        setTicketTypes(updated)
        setSelection((current) => clampSelection(current, updated))
        setStep('select')
      }
      setFormError(result.error)
    } catch {
      setFormError('Something went wrong while placing your order. Please try again.')
    }
    setPaying(false)
  }

  const errorMessage = formError && (
    <p className="form-error" role="alert">
      {formError}
    </p>
  )

  if (step === 'pay') {
    const picked = ticketTypes.filter((t) => (selection[t.id] ?? 0) > 0)
    return (
      <section className="checkout" aria-labelledby={`${ids}-pay`}>
        <h3 id={`${ids}-pay`}>Payment</h3>
        <ul className="order-lines">
          {picked.map((t) => (
            <li key={t.id}>
              <span>
                {selection[t.id]} × {t.name}
              </span>
              <span>{formatPrice(t.priceCents * selection[t.id]!, event.currency)}</span>
            </li>
          ))}
          <li className="order-lines__total">
            <span>Total</span>
            <span>{total}</span>
          </li>
        </ul>
        <p>
          Tickets for {name.trim()} ({email.trim()})
        </p>
        <p className="muted">This is a demo: no real payment is taken.</p>
        {errorMessage}
        <div className="checkout__actions">
          <button type="button" className="button button--secondary" onClick={() => setStep('select')} disabled={paying}>
            Back
          </button>
          <button type="button" className="button" onClick={pay} disabled={paying}>
            {paying ? 'Paying…' : `Pay ${total}`}
          </button>
        </div>
      </section>
    )
  }

  return (
    <form className="checkout" onSubmit={goToPayment} noValidate>
      <ul className="ticket-list">
        {ticketTypes.map((t) => {
          const max = maxSelectable(t)
          const selectId = `${ids}-qty-${t.id}`
          return (
            <li key={t.id} className="ticket-row">
              <span>
                <label htmlFor={selectId}>{t.name}</label>
                {max > 0 && <span className="ticket-row__left muted">{t.available} left</span>}
              </span>
              <span className="ticket-row__price">{formatPrice(t.priceCents, event.currency)}</span>
              {max === 0 ? (
                <span className="sold-out">Sold out</span>
              ) : (
                <select
                  id={selectId}
                  value={selection[t.id] ?? 0}
                  onChange={(e) => setQuantity(t.id, Number(e.target.value))}
                >
                  {Array.from({ length: max + 1 }, (_, n) => (
                    <option key={n} value={n}>
                      {n}
                    </option>
                  ))}
                </select>
              )}
            </li>
          )
        })}
      </ul>

      {allSoldOut ? (
        <>
          <p className="sold-out-note">All tickets for this event are sold out.</p>
          {errorMessage}
        </>
      ) : (
        <>
          <p className="checkout__total" aria-live="polite">
            Total{ticketCount > 0 && ` (${ticketCount} ${ticketCount === 1 ? 'ticket' : 'tickets'})`}:{' '}
            <strong>{total}</strong>
          </p>

          <div className="field">
            <label htmlFor={`${ids}-name`}>Name</label>
            <input
              id={`${ids}-name`}
              autoComplete="name"
              value={name}
              onChange={(e) => setName(e.target.value)}
              aria-invalid={buyerErrors.name ? true : undefined}
              aria-describedby={buyerErrors.name ? `${ids}-name-error` : undefined}
            />
            {buyerErrors.name && (
              <span id={`${ids}-name-error`} className="field__error">
                {buyerErrors.name}
              </span>
            )}
          </div>
          <div className="field">
            <label htmlFor={`${ids}-email`}>Email</label>
            <input
              id={`${ids}-email`}
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={buyerErrors.email ? true : undefined}
              aria-describedby={buyerErrors.email ? `${ids}-email-error` : undefined}
            />
            {buyerErrors.email && (
              <span id={`${ids}-email-error`} className="field__error">
                {buyerErrors.email}
              </span>
            )}
          </div>

          {errorMessage}
          <button type="submit" className="button">
            Continue to payment
          </button>
        </>
      )}
    </form>
  )
}

function onlyPicked(selection: TicketSelection): TicketSelection {
  return Object.fromEntries(Object.entries(selection).filter(([, quantity]) => quantity > 0))
}

function clampSelection(selection: TicketSelection, ticketTypes: TicketType[]): TicketSelection {
  return Object.fromEntries(
    ticketTypes.map((t) => [t.id, Math.min(selection[t.id] ?? 0, maxSelectable(t))]).filter(([, n]) => n !== 0),
  )
}
