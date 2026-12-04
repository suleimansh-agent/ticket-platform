import { type FormEvent, useId, useState } from 'react'
import type { Event, OrderLine, TicketType } from '../data/types'
import {
  type BuyerErrors,
  countTickets,
  MAX_TICKETS_PER_TYPE,
  maxSelectable,
  type PlaceOrderRequest,
  type PlaceOrderResult,
  type TicketSelection,
  totalCents,
  validateBuyer,
} from '../lib/checkout'
import { type DiscountCheckResult, discountAmountCents } from '../lib/discounts'
import { formatPrice } from '../lib/format'
import { indexSeats, isSeated, MAX_SEATS_PER_ORDER, seatLabel, seatOrderLines } from '../lib/seats'
import { OrderLines } from './OrderLines'
import { SeatPicker } from './SeatPicker'

export interface TicketPurchaseProps {
  event: Event
  /** Sends the order to the server. */
  placeOrder: (request: PlaceOrderRequest) => Promise<PlaceOrderResult>
  /** Checks a discount code on the server. Without it, the checkout doesn't ask for a code. */
  checkDiscount?: (eventId: string, code: string) => Promise<DiscountCheckResult>
  /** Called once the order is stored, e.g. to show the confirmation page. */
  onOrderPlaced: (orderId: string) => void | Promise<void>
}

type Step = 'select' | 'pay'

/** A discount code the server accepted for this checkout. */
type AppliedDiscount = Extract<DiscountCheckResult, { ok: true }>

/**
 * Two steps: pick tickets (quantities per type, or seats on the map for a seated event), enter name and email and
 * optionally a discount code, then a (fake) payment step that places the order.
 */
export function TicketPurchase({ event, placeOrder, checkDiscount, onOrderPlaced }: TicketPurchaseProps) {
  const [ticketTypes, setTicketTypes] = useState<TicketType[]>(event.ticketTypes)
  const [selection, setSelection] = useState<TicketSelection>({})
  const seated = isSeated(event)
  const [takenSeatIds, setTakenSeatIds] = useState<string[]>(event.takenSeatIds ?? [])
  const [seatIds, setSeatIds] = useState<string[]>([])
  const [name, setName] = useState('')
  const [email, setEmail] = useState('')
  const [step, setStep] = useState<Step>('select')
  const [buyerErrors, setBuyerErrors] = useState<BuyerErrors>({})
  const [formError, setFormError] = useState<string | null>(null)
  const [paying, setPaying] = useState(false)
  const [codeInput, setCodeInput] = useState('')
  const [discount, setDiscount] = useState<AppliedDiscount | null>(null)
  const [codeError, setCodeError] = useState<string | null>(null)
  const [checkingCode, setCheckingCode] = useState(false)
  const ids = useId()

  if (ticketTypes.length === 0) return <p className="muted">Tickets are not on sale yet.</p>

  const lines: OrderLine[] = seated
    ? seatOrderLines({ venue: event.venue, ticketTypes }, seatIds)
    : ticketTypes
        .filter((t) => (selection[t.id] ?? 0) > 0)
        .map((t) => ({ ticketTypeId: t.id, name: t.name, unitPriceCents: t.priceCents, quantity: selection[t.id]! }))
  const ticketCount = seated ? seatIds.length : countTickets(selection)
  const totalAmount = seated
    ? lines.reduce((sum, l) => sum + l.unitPriceCents * l.quantity, 0)
    : totalCents(ticketTypes, selection)
  const discountCents = discount ? discountAmountCents(totalAmount, discount.percentOff) : 0
  const orderDiscount = discount ? { code: discount.code, percentOff: discount.percentOff, amountCents: discountCents } : undefined
  const payAmount = totalAmount - discountCents
  const total = formatPrice(payAmount, event.currency)
  const allSoldOut = ticketTypes.every((t) => maxSelectable(t) === 0)
  const seatsById = indexSeats(event.venue.seatMap)
  const noun = seated ? 'seat' : 'ticket'

  function setQuantity(ticketTypeId: string, quantity: number) {
    setSelection((current) => ({ ...current, [ticketTypeId]: quantity }))
    setFormError(null)
  }

  function toggleSeat(seatId: string) {
    if (seatIds.includes(seatId)) {
      setSeatIds(seatIds.filter((id) => id !== seatId))
      setFormError(null)
    } else if (seatIds.length >= MAX_SEATS_PER_ORDER) {
      setFormError(`You can pick at most ${MAX_SEATS_PER_ORDER} seats in one order.`)
    } else {
      setSeatIds([...seatIds, seatId])
      setFormError(null)
    }
  }

  /** Asks the server whether the typed code works; resolves to whether it was applied. */
  async function applyCode(): Promise<boolean> {
    if (!checkDiscount) return false
    const code = codeInput.trim()
    if (!code) {
      setCodeError('Enter a discount code.')
      return false
    }
    setCheckingCode(true)
    setCodeError(null)
    try {
      const result = await checkDiscount(event.id, code)
      if (result.ok) {
        setDiscount(result)
        setCodeInput('')
        return true
      }
      setCodeError(result.error)
    } catch {
      setCodeError('The code could not be checked. Please try again.')
    } finally {
      setCheckingCode(false)
    }
    return false
  }

  function removeCode() {
    setDiscount(null)
    setCodeError(null)
  }

  async function goToPayment(e: FormEvent) {
    e.preventDefault()
    const errors = validateBuyer({ name, email })
    setBuyerErrors(errors)
    if (ticketCount === 0) {
      setFormError(seated ? 'Choose at least one seat.' : 'Choose at least one ticket.')
      return
    }
    if (errors.name || errors.email) return
    setFormError(null)
    // A code typed but not applied yet is applied now, so the payment step shows the total that will be paid.
    if (checkDiscount && !discount && codeInput.trim() && !(await applyCode())) return
    setStep('pay')
  }

  async function pay() {
    setPaying(true)
    setFormError(null)
    try {
      const picked = seated ? { seats: seatIds } : { tickets: onlyPicked(selection) }
      const result = await placeOrder({
        eventId: event.id,
        name,
        email,
        ...picked,
        ...(discount && { discountCode: discount.code }),
      })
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
      if (result.takenSeatIds) {
        // Someone else bought some of the picked seats meanwhile: show them as taken and drop them from the pick.
        const taken = new Set(result.takenSeatIds)
        setTakenSeatIds(result.takenSeatIds)
        setSeatIds((current) => current.filter((id) => !taken.has(id)))
        setStep('select')
      }
      if (result.discountRejected) {
        // The code stopped working meanwhile (used up or expired): nothing was bought; show the total without it.
        setDiscount(null)
        setStep('select')
        setFormError(`${result.error} Your total is shown without it.`)
      } else {
        setFormError(result.error)
      }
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
    return (
      <section className="checkout" aria-labelledby={`${ids}-pay`}>
        <h3 id={`${ids}-pay`}>Payment</h3>
        <OrderLines lines={lines} currency={event.currency} totalLabel="Total" totalCents={payAmount} discount={orderDiscount} />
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
      {seated ? (
        <>
          <p className="seat-limit muted">Pick up to {MAX_SEATS_PER_ORDER} seats per order.</p>
          <SeatPicker
            seatMap={event.venue.seatMap!}
            ticketTypes={ticketTypes}
            currency={event.currency}
            takenSeatIds={takenSeatIds}
            selectedSeatIds={seatIds}
            onToggle={toggleSeat}
          />
          {seatIds.length > 0 && (
            <p className="seat-selection">
              Your seats: {seatIds.map((id) => seatLabel(seatsById.get(id)!)).join('; ')}
            </p>
          )}
        </>
      ) : (
        <ul className="ticket-list">
          {ticketTypes.map((t) => {
            const max = maxSelectable(t)
            const selectId = `${ids}-qty-${t.id}`
            const leftId = `${ids}-left-${t.id}`
            return (
              <li key={t.id} className="ticket-row">
                <span>
                  <label htmlFor={selectId}>{t.name}</label>
                  {max > 0 && (
                    <span id={leftId} className="ticket-row__left muted">
                      {t.available} left
                      {/* Where fewer are left, "N left" already says where the list stops. */}
                      {t.available > MAX_TICKETS_PER_TYPE && ` · max ${MAX_TICKETS_PER_TYPE} per order`}
                    </span>
                  )}
                </span>
                <span className="ticket-row__price">{formatPrice(t.priceCents, event.currency)}</span>
                {max === 0 ? (
                  <span className="sold-out">Sold out</span>
                ) : (
                  <select
                    id={selectId}
                    aria-describedby={leftId}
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
      )}

      {allSoldOut ? (
        <>
          <p className="sold-out-note">All {seated ? 'seats' : 'tickets'} for this event are sold out.</p>
          {errorMessage}
        </>
      ) : (
        <>
          {checkDiscount && (
            <div className="field discount-field">
              {discount ? (
                <p className="discount-field__applied" role="status">
                  Discount code <strong>{discount.code}</strong> applied: {discount.percentOff}% off.{' '}
                  <button type="button" className="link-button" onClick={removeCode} aria-label={`Remove code ${discount.code}`}>
                    Remove
                  </button>
                </p>
              ) : (
                <>
                  <label htmlFor={`${ids}-code`}>Discount code</label>
                  <div className="discount-field__row">
                    <input
                      id={`${ids}-code`}
                      value={codeInput}
                      onChange={(e) => {
                        setCodeInput(e.target.value)
                        setCodeError(null)
                      }}
                      onKeyDown={(e) => {
                        // Enter here applies the code instead of going on to payment.
                        if (e.key === 'Enter') {
                          e.preventDefault()
                          void applyCode()
                        }
                      }}
                      autoComplete="off"
                      autoCapitalize="characters"
                      spellCheck={false}
                      maxLength={64}
                      aria-invalid={codeError ? true : undefined}
                      aria-describedby={codeError ? `${ids}-code-error` : undefined}
                    />
                    <button type="button" className="button button--secondary" onClick={() => void applyCode()} disabled={checkingCode}>
                      {checkingCode ? 'Checking…' : 'Apply'}
                    </button>
                  </div>
                  {codeError && (
                    <span id={`${ids}-code-error`} className="field__error" role="alert">
                      {codeError}
                    </span>
                  )}
                </>
              )}
            </div>
          )}

          {orderDiscount && ticketCount > 0 && (
            <dl className="checkout__discount">
              <div>
                <dt>Subtotal</dt>
                <dd>{formatPrice(totalAmount, event.currency)}</dd>
              </div>
              <div>
                <dt>
                  Discount {orderDiscount.code} ({orderDiscount.percentOff}% off)
                </dt>
                <dd>−{formatPrice(orderDiscount.amountCents, event.currency)}</dd>
              </div>
            </dl>
          )}
          <p className="checkout__total" aria-live="polite">
            Total{ticketCount > 0 && ` (${ticketCount} ${ticketCount === 1 ? noun : `${noun}s`})`}:{' '}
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
