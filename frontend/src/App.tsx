import { useEffect, useRef } from 'react'
import { CatalogPage } from './features/CatalogPage'
import { CheckoutForm } from './features/CheckoutForm'
import { PaymentProcessing, PaymentResult } from './features/PaymentResult'
import { PaymentSummary } from './features/PaymentSummary'
import { useAppDispatch, useAppSelector } from './store'
import { pay } from './store/checkoutSlice'

export function App() {
  const dispatch = useAppDispatch()
  const step = useAppSelector((state) => state.checkout.step)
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
        <span className="topbar__logo" aria-hidden="true">
          ◆
        </span>
        <h1>Checkout Store</h1>
      </header>

      <CatalogPage />

      {step === 'details' && <CheckoutForm />}
      {step === 'summary' && <PaymentSummary />}
      {step === 'processing' && <PaymentProcessing />}
      {step === 'result' && <PaymentResult />}
    </>
  )
}
