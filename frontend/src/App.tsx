import { useEffect, useRef } from 'react'
import { Icon } from './components/Icon'
import { CartDrawer } from './features/CartDrawer'
import { CatalogPage } from './features/CatalogPage'
import { CheckoutForm } from './features/CheckoutForm'
import { PaymentProcessing, PaymentResult } from './features/PaymentResult'
import { PaymentSummary } from './features/PaymentSummary'
import { useAppDispatch, useAppSelector } from './store'
import { cartOpened, countUnits } from './store/cartSlice'
import { pay } from './store/checkoutSlice'

export function App() {
  const dispatch = useAppDispatch()
  const step = useAppSelector((state) => state.checkout.step)
  const cart = useAppSelector((state) => state.cart)
  const units = countUnits(cart.lines)
  const resumed = useRef(false)

  // A refresh in the middle of a payment: pick it up where it was left.
  useEffect(() => {
    if (resumed.current) return
    resumed.current = true
    if (step === 'processing') void dispatch(pay())
  }, [dispatch, step])

  return (
    <>
      <header className="topbar">
        <a className="brand" href="/" aria-label="Neonbyte, home">
          <span className="brand__mark" aria-hidden="true">
            N
          </span>
          <span>
            NEON<b>BYTE</b>
          </span>
        </a>
        <button
          type="button"
          className="cart-button"
          aria-label={`Open cart, ${units} ${units === 1 ? 'item' : 'items'}`}
          onClick={() => dispatch(cartOpened())}
        >
          <Icon name="cart" size={22} />
          {units > 0 && <span className="cart-button__count">{units}</span>}
        </button>
      </header>

      <CatalogPage />

      <footer className="footer">
        <p>
          <b>NEONBYTE</b> is a demo store. Payments run in sandbox mode: no real money moves.
        </p>
        <p>
          Product photos by the{' '}
          <a href="https://unsplash.com" target="_blank" rel="noopener noreferrer">
            Unsplash
          </a>{' '}
          community.
        </p>
      </footer>

      {cart.open && step === 'browsing' && <CartDrawer />}
      {step === 'details' && <CheckoutForm />}
      {step === 'summary' && <PaymentSummary />}
      {step === 'processing' && <PaymentProcessing />}
      {step === 'result' && <PaymentResult />}
    </>
  )
}
