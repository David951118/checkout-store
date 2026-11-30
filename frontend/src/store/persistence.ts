import { initialCartState, type CartState } from './cartSlice'
import { initialCatalogState, type CatalogState } from './catalogSlice'
import { initialCheckoutState, type CheckoutState } from './checkoutSlice'

export const STORAGE_KEY = 'checkout-store:v2'

export interface RootSnapshot {
  catalog: CatalogState
  cart: CartState
  checkout: CheckoutState
}

interface PersistedState {
  filters: CatalogState['filters']
  cart: CartState['lines']
  checkout: Omit<CheckoutState, 'acceptance' | 'status' | 'error'>
}

const STEPS = ['browsing', 'details', 'summary', 'processing', 'result']

/**
 * Saves the cart and what is needed to resume the purchase after a refresh. Raw card data
 * is never part of the Redux state, so it can never end up here: only the
 * single-use card token, the brand and the last four digits are kept.
 */
export const saveState = (state: RootSnapshot, storage: Storage = localStorage): void => {
  const { acceptance: _acceptance, status: _status, error: _error, ...checkout } = state.checkout
  const persisted: PersistedState = {
    filters: state.catalog.filters,
    cart: state.cart.lines,
    checkout,
  }
  try {
    storage.setItem(STORAGE_KEY, JSON.stringify(persisted))
  } catch {
    // Storage full or blocked (private mode): the app still works, without resume.
  }
}

export const loadState = (storage: Storage = localStorage): RootSnapshot | undefined => {
  try {
    const raw = storage.getItem(STORAGE_KEY)
    if (!raw) return undefined
    const persisted = JSON.parse(raw) as Partial<PersistedState>
    const checkout = persisted.checkout
    if (!checkout || !STEPS.includes(checkout.step)) return undefined

    const resumable =
      checkout.step === 'browsing' ||
      (Array.isArray(checkout.lines) &&
        checkout.lines.length > 0 &&
        // The summary needs the token and the price to be shown again.
        (checkout.step !== 'summary' || (checkout.card !== null && checkout.quote !== null)) &&
        (checkout.step !== 'processing' || checkout.transactionId !== null || checkout.card !== null) &&
        (checkout.step !== 'result' || checkout.transaction !== null))

    return {
      catalog: {
        ...initialCatalogState,
        filters: { ...initialCatalogState.filters, ...persisted.filters },
      },
      cart: { ...initialCartState, lines: Array.isArray(persisted.cart) ? persisted.cart : [] },
      checkout: resumable
        ? { ...initialCheckoutState, ...checkout }
        : {
            ...initialCheckoutState,
            customer: checkout.customer ?? initialCheckoutState.customer,
            delivery: checkout.delivery ?? initialCheckoutState.delivery,
          },
    }
  } catch {
    return undefined
  }
}
