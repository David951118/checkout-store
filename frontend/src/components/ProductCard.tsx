import { useState } from 'react'
import { maxUnits } from '../store/cartSlice'
import type { Product } from '../types'
import { formatMoney } from '../utils/money'
import { Icon } from './Icon'
import { ProductImage } from './ProductImage'
import { QuantityStepper } from './QuantityStepper'
import { StockBadge } from './StockBadge'

interface ProductCardProps {
  product: Product
  /** The first cards are visible without scrolling: their photo is not lazy. */
  eager?: boolean
  onOpen: (product: Product) => void
  onAdd: (product: Product, quantity: number) => void
  onBuy: (product: Product, quantity: number) => void
}

export function ProductCard({ product, eager, onOpen, onAdd, onBuy }: ProductCardProps) {
  const [quantity, setQuantity] = useState(1)
  const soldOut = product.stock === 0

  return (
    <article className={`product ${soldOut ? 'product--sold-out' : ''}`}>
      <button
        type="button"
        className="product__media"
        aria-label={`View details of ${product.name}`}
        onClick={() => onOpen(product)}
      >
        <ProductImage
          url={product.imageUrl}
          width={480}
          sizes="(min-width: 1100px) 280px, (min-width: 640px) 45vw, 92vw"
          eager={eager}
        />
      </button>

      <div className="product__body">
        <p className="eyebrow">{product.category}</p>
        <h3 className="product__name">{product.name}</h3>
        <p className="product__description">{product.description}</p>

        <div className="product__meta">
          <strong className="price">{formatMoney(product.priceInCents, product.currency)}</strong>
          <StockBadge stock={product.stock} />
        </div>

        <div className="product__actions">
          <QuantityStepper
            label={product.name}
            value={quantity}
            max={maxUnits(product)}
            onChange={setQuantity}
          />
          <button
            type="button"
            className="button button--outline"
            disabled={soldOut}
            aria-label={`Add ${product.name} to cart`}
            onClick={() => onAdd(product, quantity)}
          >
            <Icon name="cart" size={18} />
            Add
          </button>
          <button
            type="button"
            className="button button--primary product__buy"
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
