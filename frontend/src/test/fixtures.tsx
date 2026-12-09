import { render } from '@testing-library/react'
import type { ReactElement } from 'react'
import { Provider } from 'react-redux'
import { createAppStore } from '../store'
import { initialCartState } from '../store/cartSlice'
import { initialCatalogState } from '../store/catalogSlice'
import { initialCheckoutState, type CheckoutState } from '../store/checkoutSlice'
import type {
  Acceptance,
  CartLine,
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
  imageUrl: 'https://images.unsplash.com/photo-headphones',
  ...overrides,
})

export const aMouse = (overrides: Partial<Product> = {}): Product =>
  aProduct({
    id: 'product-3',
    name: 'Glide Gaming Mouse',
    category: 'peripherals',
    priceInCents: 9_990_000,
    stock: 40,
    ...overrides,
  })

export const aLine = (quantity = 2, product: Product = aProduct()): CartLine => ({
  product,
  quantity,
})

export const aCatalog = (overrides: Partial<ProductCatalog> = {}): ProductCatalog => ({
  items: [aProduct(), aProduct({ id: 'product-2', name: 'Snap Instant Camera', stock: 0 }), aMouse()],
  page: 1,
  limit: 8,
  totalItems: 3,
  totalPages: 1,
  categories: ['audio', 'peripherals'],
  ...overrides,
})

const anItem = {
  productId: 'product-1',
  productName: 'Aura Wireless Headphones',
  unitPriceInCents: 34_990_000,
  quantity: 2,
}

// VAT is 19% of the products amount; the total adds it to the amount and the fees.
export const aQuote: Quote = {
  items: [anItem],
  currency: 'COP',
  amountInCents: 69_980_000,
  vatInCents: 13_296_200,
  baseFeeInCents: 250_000,
  deliveryFeeInCents: 800_000,
  totalInCents: 84_326_200,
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
  items: [anItem],
  currency: 'COP',
  amountInCents: 69_980_000,
  vatInCents: 13_296_200,
  baseFeeInCents: 250_000,
  deliveryFeeInCents: 800_000,
  totalInCents: 84_326_200,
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
  lines: [aLine()],
  source: 'product',
  customer: aCustomer,
  delivery: aDelivery,
  card: aCard,
  quote: aQuote,
  acceptance: anAcceptance,
  ...overrides,
})

export const createTestStore = (checkout: Partial<CheckoutState> = {}, cart: CartLine[] = []) =>
  createAppStore({
    catalog: initialCatalogState,
    cart: { ...initialCartState, lines: cart },
    checkout: { ...initialCheckoutState, ...checkout },
  })

export const renderWithStore = (
  ui: ReactElement,
  checkout: Partial<CheckoutState> = {},
  cart: CartLine[] = [],
) => {
  const store = createTestStore(checkout, cart)
  return { store, ...render(<Provider store={store}>{ui}</Provider>) }
}
