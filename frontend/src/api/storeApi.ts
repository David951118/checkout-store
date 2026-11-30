import { config } from '../runtime-config'
import type {
  CartLine,
  CatalogFilters,
  Customer,
  DeliveryAddress,
  Product,
  ProductCatalog,
  Quote,
  TokenizedCard,
  Transaction,
} from '../types'
import { requestJson } from './http'

export const PAGE_SIZE = 8

const url = (path: string) => `${config.apiUrl}${path}`

export const fetchProducts = (filters: CatalogFilters): Promise<ProductCatalog> => {
  const [sortBy, order] = filters.sort.split('-')
  const params = new URLSearchParams({
    page: String(filters.page),
    limit: String(PAGE_SIZE),
    sortBy,
    order,
  })
  if (filters.search.trim()) params.set('search', filters.search.trim())
  if (filters.category) params.set('category', filters.category)
  if (filters.inStock) params.set('inStock', 'true')
  return requestJson(url(`/products?${params.toString()}`))
}

export const fetchProduct = (id: string): Promise<Product> =>
  requestJson(url(`/products/${id}`))

/** Only ids and quantities travel to the API: prices are computed there. */
const toItems = (lines: CartLine[]) =>
  lines.map(({ product, quantity }) => ({ productId: product.id, quantity }))

export const fetchQuote = (lines: CartLine[]): Promise<Quote> =>
  requestJson(url('/quotes'), {
    method: 'POST',
    body: JSON.stringify({ items: toItems(lines) }),
  })

export interface NewOrder {
  lines: CartLine[]
  customer: Customer
  delivery: DeliveryAddress
}

export const createTransaction = (order: NewOrder): Promise<Transaction> => {
  const { postalCode, ...address } = order.delivery
  return requestJson(url('/transactions'), {
    method: 'POST',
    body: JSON.stringify({
      items: toItems(order.lines),
      customer: order.customer,
      delivery: postalCode.trim() ? { ...address, postalCode } : address,
    }),
  })
}

export interface PaymentTokens {
  acceptanceToken: string
  personalDataAuthToken: string
}

export const payTransaction = (
  transactionId: string,
  card: TokenizedCard,
  tokens: PaymentTokens,
): Promise<Transaction> =>
  requestJson(url(`/transactions/${transactionId}/payment`), {
    method: 'POST',
    body: JSON.stringify({
      cardToken: card.token,
      cardBrand: card.brand,
      cardLastFour: card.lastFour,
      installments: card.installments,
      // Picked one by one: the API rejects any field it does not know.
      acceptanceToken: tokens.acceptanceToken,
      personalDataAuthToken: tokens.personalDataAuthToken,
    }),
  })

export const fetchTransaction = (id: string): Promise<Transaction> =>
  requestJson(url(`/transactions/${id}`))
