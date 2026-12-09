import { Backdrop } from '../components/Backdrop'
import { Icon } from '../components/Icon'
import { ProductImage } from '../components/ProductImage'
import { QuantityStepper } from '../components/QuantityStepper'
import { useAppDispatch, useAppSelector } from '../store'
import {
  cartClosed,
  maxUnits,
  productRemoved,
  quantityChanged,
  subtotalInCents,
} from '../store/cartSlice'
import { checkoutStarted } from '../store/checkoutSlice'
import { formatMoney } from '../utils/money'

/** The cart: products picked so far, editable, and the way into the payment. */
export function CartDrawer() {
  const dispatch = useAppDispatch()
  const lines = useAppSelector((state) => state.cart.lines)
  const close = () => dispatch(cartClosed())

  const checkout = () => {
    dispatch(cartClosed())
    dispatch(checkoutStarted({ lines, source: 'cart' }))
  }

  if (lines.length === 0) {
    return (
      <Backdrop title="Your cart" variant="drawer" onClose={close}>
        <div className="empty">
          <Icon name="cart" size={40} />
          <p>Your cart is empty.</p>
          <button type="button" className="button button--primary" onClick={close}>
            Browse the gear
          </button>
        </div>
      </Backdrop>
    )
  }

  const currency = lines[0].product.currency

  return (
    <Backdrop title="Your cart" variant="drawer" onClose={close}>
      <ul className="cart-lines">
        {lines.map(({ product, quantity }) => (
          <li key={product.id} className="cart-line">
            <ProductImage
              className="cart-line__photo"
              url={product.imageUrl}
              width={160}
              sizes="80px"
            />
            <div className="cart-line__info">
              <p className="cart-line__name">{product.name}</p>
              <p className="cart-line__price">
                {formatMoney(product.priceInCents * quantity, product.currency)}
              </p>
              <div className="cart-line__actions">
                <QuantityStepper
                  label={product.name}
                  value={quantity}
                  max={maxUnits(product)}
                  onChange={(value) =>
                    dispatch(quantityChanged({ productId: product.id, quantity: value }))
                  }
                />
                <button
                  type="button"
                  className="icon-button"
                  aria-label={`Remove ${product.name} from cart`}
                  onClick={() => dispatch(productRemoved(product.id))}
                >
                  <Icon name="trash" size={18} />
                </button>
              </div>
            </div>
          </li>
        ))}
      </ul>

      <dl className="summary">
        <div className="summary__total">
          <dt>Subtotal</dt>
          <dd>{formatMoney(subtotalInCents(lines), currency)}</dd>
        </div>
      </dl>
      <p className="form__hint">IVA (19%), the base fee and the delivery fee are added in the summary.</p>

      <button type="button" className="button button--primary button--block" onClick={checkout}>
        <Icon name="card" size={18} />
        Pay with credit card
      </button>
      <button type="button" className="button button--ghost button--block" onClick={close}>
        Keep shopping
      </button>
    </Backdrop>
  )
}
