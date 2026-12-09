import { Backdrop } from '../components/Backdrop'
import { CardBrandLogo } from '../components/CardBrandLogo'
import { CheckoutSteps } from '../components/CheckoutSteps'
import { OrderLines } from '../components/OrderLines'
import { useAppDispatch, useAppSelector } from '../store'
import { detailsReopened, pay } from '../store/checkoutSlice'
import { formatMoney } from '../utils/money'

/** Screen 3: what will be charged, in a backdrop, with the payment button. */
export function PaymentSummary() {
  const dispatch = useAppDispatch()
  const { quote, card, delivery, error } = useAppSelector((state) => state.checkout)
  if (!quote) return null

  const money = (amount: number) => formatMoney(amount, quote.currency)

  return (
    <Backdrop title="Payment summary" onClose={() => dispatch(detailsReopened())}>
      <CheckoutSteps current={2} />
      <OrderLines
        currency={quote.currency}
        lines={quote.items.map((item) => ({
          id: item.productId,
          name: item.productName,
          quantity: item.quantity,
          totalInCents: item.unitPriceInCents * item.quantity,
        }))}
      />

      <dl className="summary summary--breakdown">
        <div>
          <dt>Products</dt>
          <dd>{money(quote.amountInCents)}</dd>
        </div>
        <div>
          <dt>IVA (19%)</dt>
          {/* A quote saved before the API returned the VAT does not have it. */}
          <dd>{money(quote.vatInCents ?? 0)}</dd>
        </div>
        <div>
          <dt>Base fee</dt>
          <dd>{money(quote.baseFeeInCents)}</dd>
        </div>
        <div>
          <dt>Delivery fee</dt>
          <dd>{money(quote.deliveryFeeInCents)}</dd>
        </div>
        <div className="summary__total">
          <dt>Total</dt>
          <dd>{money(quote.totalInCents)}</dd>
        </div>
      </dl>

      <ul className="summary__details">
        {card && (
          <li>
            <CardBrandLogo brand={card.brand} />
            <span>
              Card ending in {card.lastFour}
              {card.installments > 1 && ` · ${card.installments} installments`}
            </span>
          </li>
        )}
        <li>
          Deliver to {delivery.address}, {delivery.city}
        </li>
      </ul>

      {error && (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      )}

      <button
        type="button"
        className="button button--primary button--block"
        onClick={() => void dispatch(pay())}
      >
        Pay {money(quote.totalInCents)}
      </button>
      <button
        type="button"
        className="button button--ghost button--block"
        onClick={() => dispatch(detailsReopened())}
      >
        Edit details
      </button>
    </Backdrop>
  )
}
