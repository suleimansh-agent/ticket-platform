import type { OrderDiscount, OrderLine } from '../data/types'
import { formatPrice } from '../lib/format'

export interface OrderLinesProps {
  lines: readonly OrderLine[]
  currency: string
  totalLabel: string
  totalCents: number
  /** Shown as its own line before the total. */
  discount?: OrderDiscount
}

/** "2 × VIP  €160.00" per line, the seats under it when there are any, the discount if any, then the total. */
export function OrderLines({ lines, currency, totalLabel, totalCents, discount }: OrderLinesProps) {
  return (
    <ul className="order-lines">
      {lines.map((line) => (
        <li key={line.ticketTypeId}>
          <span>
            <span>
              {line.quantity} × {line.name}
            </span>
            {line.seats && line.seats.length > 0 && (
              <span className="order-lines__seats muted">{line.seats.map((s) => s.label).join('; ')}</span>
            )}
          </span>
          <span>{formatPrice(line.unitPriceCents * line.quantity, currency)}</span>
        </li>
      ))}
      {discount && (
        <li className="order-lines__discount">
          <span>
            Discount {discount.code} ({discount.percentOff}% off)
          </span>
          <span>−{formatPrice(discount.amountCents, currency)}</span>
        </li>
      )}
      <li className="order-lines__total">
        <span>{totalLabel}</span>
        <span>{formatPrice(totalCents, currency)}</span>
      </li>
    </ul>
  )
}
