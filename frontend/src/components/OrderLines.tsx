import { formatMoney } from '../utils/money'

interface Line {
  id: string
  name: string
  quantity: number
  /** Omit it while the order has not been priced yet. */
  totalInCents?: number
}

/** The products of an order, one per row, with the price of each line. */
export function OrderLines({ lines, currency }: { lines: Line[]; currency?: string }) {
  return (
    <ul className="order-lines" aria-label="Products in this order">
      {lines.map((line) => (
        <li key={line.id}>
          <span>
            <b>{line.quantity} ×</b> {line.name}
          </span>
          {line.totalInCents !== undefined && (
            <span>{formatMoney(line.totalInCents, currency)}</span>
          )}
        </li>
      ))}
    </ul>
  )
}
