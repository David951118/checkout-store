import { useState } from 'react'
import { Backdrop } from '../components/Backdrop'
import { Icon } from '../components/Icon'
import { ProductImage } from '../components/ProductImage'
import { QuantityStepper } from '../components/QuantityStepper'
import { StockBadge } from '../components/StockBadge'
import { maxUnits } from '../store/cartSlice'
import type { Product } from '../types'
import { formatMoney } from '../utils/money'

interface ProductDetailProps {
  product: Product
  onClose: () => void
  onAdd: (product: Product, quantity: number) => void
  onBuy: (product: Product, quantity: number) => void
}

/** The product page: bigger photo, full description, price and units available. */
export function ProductDetail({ product, onClose, onAdd, onBuy }: ProductDetailProps) {
  const [quantity, setQuantity] = useState(1)
  const soldOut = product.stock === 0

  return (
    <Backdrop title={product.name} onClose={onClose}>
      <div className="detail">
        <ProductImage
          className="detail__photo"
          url={product.imageUrl}
          width={720}
          sizes="(min-width: 640px) 520px, 100vw"
          eager
        />
        <p className="eyebrow">{product.category}</p>
        <p className="detail__description">{product.description}</p>

        <div className="product__meta">
          <strong className="price price--large">
            {formatMoney(product.priceInCents, product.currency)}
          </strong>
          <StockBadge stock={product.stock} />
        </div>

        <div className="detail__quantity">
          <span>Quantity</span>
          <QuantityStepper
            label={product.name}
            value={quantity}
            max={maxUnits(product)}
            onChange={setQuantity}
          />
        </div>

        <button
          type="button"
          className="button button--primary button--block"
          disabled={soldOut}
          onClick={() => onBuy(product, quantity)}
        >
          <Icon name="card" size={18} />
          Pay with credit card
        </button>
        <button
          type="button"
          className="button button--outline button--block"
          disabled={soldOut}
          onClick={() => onAdd(product, quantity)}
        >
          <Icon name="cart" size={18} />
          Add to cart
        </button>
      </div>
    </Backdrop>
  )
}
