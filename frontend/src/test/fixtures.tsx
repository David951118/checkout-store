import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { Provider } from 'react-redux'
import { createAppStore } from '../store'
import { initialCatalogState } from '../store/catalogSlice'
import { initialCheckoutState, type CheckoutState } from '../store/checkoutSlice'
import type {
  Acceptance,
  Product,
  ProductCatalog,
  Quote,
  TokenizedCard,
  Transaction,
} from '../types'

export const aProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'product-1',
  name: 'Aura Wireless Headphones',
  description: 'Noise cancelling headphones',
  category: 'audio',
  priceInCents: 34_990_000,
  currency: 'COP',
  stock: 12,
  imageUrl: '/images/products/headphones.svg',
  ...overrides,
})

export const aCatalog = (overrides: Partial<ProductCatalog> = {}): ProductCatalog => ({
  items: [aProduct(), aProduct({ id: 'product-2', name: 'Snap Instant Camera', stock: 0 })],
  page: 1,
  limit: 6,
  totalItems: 2,
  totalPages: 1,
  categories: ['audio', 'home'],
  ...overrides,
})

export const aQuote: Quote = {
  productId: 'product-1',
  quantity: 2,
  currency: 'COP',
  amountInCents: 69_980_000,
  baseFeeInCents: 250_000,
  deliveryFeeInCents: 800_000,
  totalInCents: 71_030_000,
}

export const aCard: TokenizedCard = {
  token: 'tok_test_123',
  brand: 'VISA',
  lastFour: '4242',
  holder: 'Ada Lovelace',
  installments: 1,
}

export const anAcceptance: Acceptance = {
  acceptanceToken: 'acceptance-token',
  personalDataAuthToken: 'personal-token',
  termsUrl: 'https://gateway.test/terms.pdf',
  personalDataUrl: 'https://gateway.test/data.pdf',
}

export const aCustomer = {
  fullName: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '+573001112233',
}

export const aDelivery = {
  address: 'Calle 100 # 15-20',
  city: 'Bogotá',
  region: 'Cundinamarca',
  postalCode: '',
}

export const aTransaction = (overrides: Partial<Transaction> = {}): Transaction => ({
  id: 'transaction-1',
  reference: 'ORD-1-ABC',
  status: 'APPROVED',
  statusMessage: null,
  productId: 'product-1',
  quantity: 2,
  currency: 'COP',
  amountInCents: 69_980_000,
  baseFeeInCents: 250_000,
  deliveryFeeInCents: 800_000,
  totalInCents: 71_030_000,
  cardBrand: 'VISA',
  cardLastFour: '4242',
  delivery: {
    id: 'delivery-1',
    status: 'ASSIGNED',
    address: 'Calle 100 # 15-20',
    city: 'Bogotá',
  },
  ...overrides,
})

/** A checkout that already reached the summary screen. */
export const atSummary = (overrides: Partial<CheckoutState> = {}): CheckoutState => ({
  ...initialCheckoutState,
  step: 'summary',
  product: aProduct(),
  quantity: 2,
  customer: aCustomer,
  delivery: aDelivery,
  card: aCard,
  quote: aQuote,
  acceptance: anAcceptance,
  ...overrides,
})

export const createTestStore = (checkout: Partial<CheckoutState> = {}) =>
  createAppStore({
    catalog: initialCatalogState,
    checkout: { ...initialCheckoutState, ...checkout },
  })

export const renderWithStore = (ui: ReactElement, checkout: Partial<CheckoutState> = {}) => {
  const store = createTestStore(checkout)
  return { store, ...render(<Provider store={store}>{ui}</Provider>) }
}
