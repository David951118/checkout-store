import { createSlice, type PayloadAction } from '@reduxjs/toolkit'
import type { CartLine, Product } from '../types'

/** Same limits the API enforces. */
export const MAX_UNITS_PER_ORDER = 10
export const MAX_LINES_PER_ORDER = 10

export interface CartState {
  lines: CartLine[]
  /** Whether the cart drawer is visible. */
  open: boolean
}

export const initialCartState: CartState = { lines: [], open: false }

/** Units of a product that one order can hold: its stock, capped by the limit. */
export const maxUnits = (product: Product): number =>
  Math.min(product.stock, MAX_UNITS_PER_ORDER)

export const countUnits = (lines: CartLine[]): number =>
  lines.reduce((total, line) => total + line.quantity, 0)

export const subtotalInCents = (lines: CartLine[]): number =>
  lines.reduce((total, line) => total + line.product.priceInCents * line.quantity, 0)

const cartSlice = createSlice({
  name: 'cart',
  initialState: initialCartState,
  reducers: {
    /** Adds units of a product, merging with the line it may already have. */
    productAdded(state, action: PayloadAction<CartLine>) {
      const { product, quantity } = action.payload
      const limit = maxUnits(product)
      if (limit === 0) return

      const line = state.lines.find((existing) => existing.product.id === product.id)
      if (line) {
        line.product = product
        line.quantity = Math.min(line.quantity + quantity, limit)
      } else if (state.lines.length < MAX_LINES_PER_ORDER) {
        state.lines.push({ product, quantity: Math.min(quantity, limit) })
      }
    },
    quantityChanged(state, action: PayloadAction<{ productId: string; quantity: number }>) {
      const line = state.lines.find((existing) => existing.product.id === action.payload.productId)
      if (!line) return
      line.quantity = Math.max(1, Math.min(action.payload.quantity, maxUnits(line.product)))
    },
    productRemoved(state, action: PayloadAction<string>) {
      state.lines = state.lines.filter((line) => line.product.id !== action.payload)
    },
    cartCleared(state) {
      state.lines = []
    },
    cartOpened(state) {
      state.open = true
    },
    cartClosed(state) {
      state.open = false
    },
  },
})

export const {
  productAdded,
  quantityChanged,
  productRemoved,
  cartCleared,
  cartOpened,
  cartClosed,
} = cartSlice.actions
export const cartReducer = cartSlice.reducer
