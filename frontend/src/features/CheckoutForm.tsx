import { useEffect, useState, type FormEvent } from 'react'
import { Backdrop } from '../components/Backdrop'
import { CardBrandLogo } from '../components/CardBrandLogo'
import { CheckoutSteps } from '../components/CheckoutSteps'
import { Icon } from '../components/Icon'
import { OrderLines } from '../components/OrderLines'
import { TextField } from '../components/TextField'
import { useAppDispatch, useAppSelector } from '../store'
import { checkoutClosed, loadAcceptance, submitDetails } from '../store/checkoutSlice'
import type { CardInput } from '../types'
import { cvcLength, detectBrand, digitsOnly, formatCardNumber, formatExpiry } from '../utils/card'
import { validateCheckoutForm, type FormErrors } from '../utils/validation'

const INSTALLMENTS = [1, 2, 3, 6, 12, 24, 36]
const EMPTY_CARD: CardInput = { number: '', holder: '', expiry: '', cvc: '' }

/** Screen 2: credit card and delivery information, in a modal. */
export function CheckoutForm() {
  const dispatch = useAppDispatch()
  const checkout = useAppSelector((state) => state.checkout)
  const { lines, acceptance, status, error } = checkout

  // Card data stays in this component: it is never written to Redux or storage.
  const [card, setCard] = useState<CardInput>(EMPTY_CARD)
  const [installments, setInstallments] = useState(1)
  const [customer, setCustomer] = useState(checkout.customer)
  const [delivery, setDelivery] = useState(checkout.delivery)
  const [termsAccepted, setTermsAccepted] = useState(false)
  const [errors, setErrors] = useState<FormErrors>({})

  useEffect(() => {
    if (!acceptance) void dispatch(loadAcceptance())
  }, [dispatch, acceptance])

  const brand = detectBrand(card.number)
  const submitting = status === 'loading'

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault()
    const found = validateCheckoutForm({ card, customer, delivery, termsAccepted })
    setErrors(found)
    if (Object.keys(found).length === 0) {
      void dispatch(submitDetails({ card, installments, customer, delivery }))
    }
  }

  return (
    <Backdrop title="Payment and delivery" onClose={() => dispatch(checkoutClosed())}>
      <form className="form" noValidate onSubmit={handleSubmit}>
        <CheckoutSteps current={1} />
        <OrderLines
          lines={lines.map(({ product, quantity }) => ({
            id: product.id,
            name: product.name,
            quantity,
          }))}
        />

        <fieldset>
          <legend>Credit card</legend>
          <TextField
            label="Card number"
            inputMode="numeric"
            autoComplete="cc-number"
            placeholder="4242 4242 4242 4242"
            value={card.number}
            error={errors.number}
            adornment={<CardBrandLogo brand={brand} />}
            onChange={(value) => setCard({ ...card, number: formatCardNumber(value) })}
          />
          <TextField
            label="Name on card"
            autoComplete="cc-name"
            maxLength={60}
            value={card.holder}
            error={errors.holder}
            onChange={(holder) => setCard({ ...card, holder })}
          />
          <div className="form__row">
            <TextField
              label="Expiry (MM/YY)"
              inputMode="numeric"
              autoComplete="cc-exp"
              placeholder="MM/YY"
              value={card.expiry}
              error={errors.expiry}
              onChange={(value) => setCard({ ...card, expiry: formatExpiry(value) })}
            />
            <TextField
              label="Security code"
              type="password"
              inputMode="numeric"
              autoComplete="cc-csc"
              placeholder="CVC"
              value={card.cvc}
              error={errors.cvc}
              onChange={(value) =>
                setCard({ ...card, cvc: digitsOnly(value).slice(0, cvcLength(brand)) })
              }
            />
          </div>
          <div className="field">
            <label htmlFor="installments">Installments</label>
            <select
              id="installments"
              value={installments}
              onChange={(event) => setInstallments(Number(event.target.value))}
            >
              {INSTALLMENTS.map((count) => (
                <option key={count} value={count}>
                  {count}
                </option>
              ))}
            </select>
          </div>
        </fieldset>

        <fieldset>
          <legend>Contact</legend>
          <TextField
            label="Full name"
            autoComplete="name"
            maxLength={120}
            value={customer.fullName}
            error={errors.fullName}
            onChange={(fullName) => setCustomer({ ...customer, fullName })}
          />
          <TextField
            label="Email"
            type="email"
            autoComplete="email"
            maxLength={160}
            value={customer.email}
            error={errors.email}
            onChange={(email) => setCustomer({ ...customer, email })}
          />
          <TextField
            label="Phone"
            type="tel"
            autoComplete="tel"
            placeholder="+573001112233"
            maxLength={16}
            value={customer.phone}
            error={errors.phone}
            onChange={(phone) => setCustomer({ ...customer, phone })}
          />
        </fieldset>

        <fieldset>
          <legend>Delivery</legend>
          <TextField
            label="Address"
            autoComplete="street-address"
            maxLength={200}
            value={delivery.address}
            error={errors.address}
            onChange={(address) => setDelivery({ ...delivery, address })}
          />
          <div className="form__row">
            <TextField
              label="City"
              autoComplete="address-level2"
              maxLength={80}
              value={delivery.city}
              error={errors.city}
              onChange={(city) => setDelivery({ ...delivery, city })}
            />
            <TextField
              label="State / Department"
              autoComplete="address-level1"
              maxLength={80}
              value={delivery.region}
              error={errors.region}
              onChange={(region) => setDelivery({ ...delivery, region })}
            />
          </div>
          <TextField
            label="Postal code (optional)"
            autoComplete="postal-code"
            maxLength={10}
            value={delivery.postalCode}
            error={errors.postalCode}
            onChange={(postalCode) => setDelivery({ ...delivery, postalCode })}
          />
        </fieldset>

        <div className={`terms ${errors.terms ? 'field--invalid' : ''}`}>
          <label>
            <input
              type="checkbox"
              checked={termsAccepted}
              onChange={(event) => setTermsAccepted(event.target.checked)}
            />
            <span>
              I accept the{' '}
              <a href={acceptance?.termsUrl} target="_blank" rel="noopener noreferrer">
                terms and conditions
              </a>{' '}
              and the{' '}
              <a href={acceptance?.personalDataUrl} target="_blank" rel="noopener noreferrer">
                personal data policy
              </a>
            </span>
          </label>
          {errors.terms && (
            <p className="field__error" role="alert">
              {errors.terms}
            </p>
          )}
        </div>

        {error && (
          <p className="notice notice--error" role="alert">
            {error}
          </p>
        )}

        <p className="form__hint form__hint--secure">
          <Icon name="shield" size={18} />
          Your card is sent encrypted to the payment gateway. We never store it.
        </p>
        <button type="submit" className="button button--primary button--block" disabled={submitting}>
          {submitting ? 'Verifying card…' : 'Continue to summary'}
        </button>
      </form>
    </Backdrop>
  )
}
