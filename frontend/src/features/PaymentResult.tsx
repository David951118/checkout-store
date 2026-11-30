import { Backdrop } from '../components/Backdrop'
import { CheckoutSteps } from '../components/CheckoutSteps'
import { Icon, type IconName } from '../components/Icon'
import { OrderLines } from '../components/OrderLines'
import { useAppDispatch, useAppSelector } from '../store'
import { loadProducts } from '../store/catalogSlice'
import { checkoutClosed, pay } from '../store/checkoutSlice'
import type { TransactionStatus } from '../types'
import { formatMoney } from '../utils/money'

interface Outcome {
  tone: 'success' | 'failure' | 'waiting'
  icon: IconName
  title: string
  message: string
}

const OUTCOMES: Record<TransactionStatus, Outcome> = {
  APPROVED: {
    tone: 'success',
    icon: 'check',
    title: 'Payment approved',
    message: 'Your order is confirmed and is being prepared for delivery.',
  },
  DECLINED: {
    tone: 'failure',
    icon: 'close',
    title: 'Payment declined',
    message: 'Your card was not charged. You can try again with another card.',
  },
  VOIDED: {
    tone: 'failure',
    icon: 'close',
    title: 'Payment voided',
    message: 'The payment was cancelled and your card was not charged.',
  },
  ERROR: {
    tone: 'failure',
    icon: 'alert',
    title: 'Payment failed',
    message: 'Something went wrong while processing the payment.',
  },
  PENDING: {
    tone: 'waiting',
    icon: 'clock',
    title: 'Payment in progress',
    message: 'Your bank is still confirming the payment. This can take a moment.',
  },
}

/** Screen 4 (in progress): shown while the payment is being processed. */
export function PaymentProcessing() {
  return (
    <Backdrop title="Processing your payment">
      <div className="result" role="status">
        <span className="spinner" aria-hidden="true" />
        <p>Please do not close this window.</p>
      </div>
    </Backdrop>
  )
}

/** Screen 4: the final status of the transaction. */
export function PaymentResult() {
  const dispatch = useAppDispatch()
  const { transaction, error } = useAppSelector((state) => state.checkout)
  if (!transaction) return null

  const outcome = OUTCOMES[transaction.status]

  const backToStore = () => {
    dispatch(checkoutClosed())
    // Screen 5: the product page again, with the stock updated.
    void dispatch(loadProducts())
  }

  return (
    <Backdrop title={outcome.title} onClose={backToStore}>
      <CheckoutSteps current={3} />
      <div className={`result result--${outcome.tone}`}>
        <span className="result__icon">
          <Icon name={outcome.icon} size={30} />
        </span>
        <p>{transaction.statusMessage ?? outcome.message}</p>
      </div>

      <OrderLines
        currency={transaction.currency}
        lines={transaction.items.map((item) => ({
          id: item.productId,
          name: item.productName,
          quantity: item.quantity,
          totalInCents: item.unitPriceInCents * item.quantity,
        }))}
      />

      <dl className="summary">
        <div>
          <dt>Transaction</dt>
          <dd>{transaction.reference}</dd>
        </div>
        <div>
          <dt>Total</dt>
          <dd>{formatMoney(transaction.totalInCents, transaction.currency)}</dd>
        </div>
        {transaction.cardLastFour && (
          <div>
            <dt>Card</dt>
            <dd>
              {transaction.cardBrand} ending in {transaction.cardLastFour}
            </dd>
          </div>
        )}
        {transaction.status === 'APPROVED' && (
          <div>
            <dt>Delivery</dt>
            <dd>
              {transaction.delivery.status === 'BACKORDERED'
                ? 'Waiting for restock'
                : `${transaction.delivery.address}, ${transaction.delivery.city}`}
            </dd>
          </div>
        )}
      </dl>

      {error && (
        <p className="notice notice--error" role="alert">
          {error}
        </p>
      )}

      {transaction.status === 'PENDING' && (
        <button
          type="button"
          className="button button--outline button--block"
          onClick={() => void dispatch(pay())}
        >
          Check status again
        </button>
      )}
      <button type="button" className="button button--primary button--block" onClick={backToStore}>
        Back to store
      </button>
    </Backdrop>
  )
}
