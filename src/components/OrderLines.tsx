import type { OrderLine } from '../data/types'
import { formatPrice } from '../lib/format'

export interface OrderLinesProps {
  lines: readonly OrderLine[]
  currency: string
  totalLabel: string
  totalCents: number
}

/** "2 × VIP  €160.00" per line, the seats under it when there are any, then the total. */
export function OrderLines({ lines, currency, totalLabel, totalCents }: OrderLinesProps) {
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
      <li className="order-lines__total">
        <span>{totalLabel}</span>
        <span>{formatPrice(totalCents, currency)}</span>
      </li>
    </ul>
  )
}
