export interface Product {
  id: string
  name: string
  description: string
  category: string
  priceInCents: number
  currency: string
  stock: number
  imageUrl: string
}

export interface ProductCatalog {
  items: Product[]
  page: number
  limit: number
  totalItems: number
  totalPages: number
  categories: string[]
}

export type SortOption = 'name-asc' | 'price-asc' | 'price-desc'

export interface CatalogFilters {
  page: number
  search: string
  category: string
  inStock: boolean
  sort: SortOption
}

/** A product and how many units of it: a line of the cart. */
export interface CartLine {
  product: Product
  quantity: number
}

/** A priced line of an order, as the API returns it. */
export interface OrderItem {
  productId: string
  productName: string
  unitPriceInCents: number
  quantity: number
}

export interface Quote {
  items: OrderItem[]
  currency: string
  amountInCents: number
  /** VAT (IVA, 19% of amountInCents), computed by the API. */
  vatInCents: number
  baseFeeInCents: number
  deliveryFeeInCents: number
  totalInCents: number
}

export interface Customer {
  fullName: string
  email: string
  phone: string
}

export interface DeliveryAddress {
  address: string
  city: string
  region: string
  postalCode: string
}

export type TransactionStatus =
  | 'PENDING'
  | 'APPROVED'
  | 'DECLINED'
  | 'VOIDED'
  | 'ERROR'

export type DeliveryStatus = 'PENDING' | 'ASSIGNED' | 'BACKORDERED' | 'CANCELLED'

export interface Transaction {
  id: string
  reference: string
  status: TransactionStatus
  statusMessage: string | null
  items: OrderItem[]
  currency: string
  amountInCents: number
  vatInCents: number
  baseFeeInCents: number
  deliveryFeeInCents: number
  totalInCents: number
  cardBrand: string | null
  cardLastFour: string | null
  delivery: { id: string; status: DeliveryStatus; address: string; city: string }
}

export type CardBrand = 'VISA' | 'MASTERCARD' | 'AMEX' | 'UNKNOWN'

/** Raw card data. It only lives in the form component, never in the store. */
export interface CardInput {
  number: string
  holder: string
  expiry: string
  cvc: string
}

/** What is safe to keep after tokenizing: no number, no CVC. */
export interface TokenizedCard {
  token: string
  brand: string
  lastFour: string
  holder: string
  installments: number
}

export interface Acceptance {
  acceptanceToken: string
  personalDataAuthToken: string
  termsUrl: string
  personalDataUrl: string
}
