import { useState } from 'react'
import type { Product } from '../types'
import { formatMoney } from '../utils/money'

export const MAX_UNITS_PER_ORDER = 10
const LOW_STOCK = 5

interface ProductCardProps {
  product: Product
  onBuy: (product: Product, quantity: number) => void
}

const stockLabel = (stock: number): string => {
  if (stock === 0) return 'Sold out'
  if (stock <= LOW_STOCK) return `Only ${stock} left`
  return `${stock} in stock`
}

export function ProductCard({ product, onBuy }: ProductCardProps) {
  const [quantity, setQuantity] = useState(1)
  const soldOut = product.stock === 0
  const maxQuantity = Math.min(product.stock, MAX_UNITS_PER_ORDER)
  const stockTone = soldOut ? 'out' : product.stock <= LOW_STOCK ? 'low' : 'ok'

  return (
    <article className={`product ${soldOut ? 'product--sold-out' : ''}`}>
      <img
        className="product__image"
        src={product.imageUrl}
        alt=""
        width={400}
        height={300}
        loading="lazy"
        decoding="async"
      />
      <div className="product__body">
        <p className="product__category">{product.category}</p>
        <h2 className="product__name">{product.name}</h2>
        <p className="product__description">{product.description}</p>

        <div className="product__meta">
          <strong className="product__price">
            {formatMoney(product.priceInCents, product.currency)}
          </strong>
          <span className={`badge badge--${stockTone}`}>{stockLabel(product.stock)}</span>
        </div>

        <div className="product__actions">
          <div className="stepper" role="group" aria-label={`Quantity of ${product.name}`}>
            <button
              type="button"
              aria-label="Remove one unit"
              disabled={soldOut || quantity <= 1}
              onClick={() => setQuantity(quantity - 1)}
            >
              −
            </button>
            <output aria-live="polite">{soldOut ? 0 : quantity}</output>
            <button
              type="button"
              aria-label="Add one unit"
              disabled={soldOut || quantity >= maxQuantity}
              onClick={() => setQuantity(quantity + 1)}
            >
              +
            </button>
          </div>
          <button
            type="button"
            className="button button--primary"
            disabled={soldOut}
            aria-label={`Pay ${product.name} with credit card`}
            onClick={() => onBuy(product, quantity)}
          >
            Pay with credit card
          </button>
        </div>
      </div>
    </article>
  )
}
