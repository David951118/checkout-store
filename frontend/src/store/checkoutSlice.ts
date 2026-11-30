import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { fetchAcceptance, tokenizeCard } from '../api/gatewayApi'
import { ApiError } from '../api/http'
import {
  createTransaction,
  fetchQuote,
  fetchTransaction,
  payTransaction,
} from '../api/storeApi'
import type {
  Acceptance,
  CardInput,
  CartLine,
  Customer,
  DeliveryAddress,
  Quote,
  TokenizedCard,
  Transaction,
} from '../types'
import { cartCleared } from './cartSlice'

/**
 * The five screens of the purchase:
 * browsing (product page) -> details (card + delivery) -> summary
 * -> processing -> result -> browsing.
 */
export type CheckoutStep = 'browsing' | 'details' | 'summary' | 'processing' | 'result'

export type CheckoutSource = 'cart' | 'product'

export interface CheckoutState {
  step: CheckoutStep
  /** What is being bought: the whole cart, or one product bought directly. */
  lines: CartLine[]
  /** Where the purchase started; a paid cart is emptied, a direct buy is not. */
  source: CheckoutSource
  customer: Customer
  delivery: DeliveryAddress
  /** Tokenized card. The number and the CVC are never stored. */
  card: TokenizedCard | null
  quote: Quote | null
  transactionId: string | null
  transaction: Transaction | null
  acceptance: Acceptance | null
  status: 'idle' | 'loading'
  error: string | null
}

export const initialCheckoutState: CheckoutState = {
  step: 'browsing',
  lines: [],
  source: 'product',
  customer: { fullName: '', email: '', phone: '' },
  delivery: { address: '', city: '', region: '', postalCode: '' },
  card: null,
  quote: null,
  transactionId: null,
  transaction: null,
  acceptance: null,
  status: 'idle',
  error: null,
}

type ThunkConfig = { state: { checkout: CheckoutState } }

/** How long the app waits for a payment that the gateway has not decided. */
export const polling = { attempts: 10, delayMs: 2000 }

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

const waitForFinalStatus = async (transaction: Transaction): Promise<Transaction> => {
  let current = transaction
  for (let attempt = 0; attempt < polling.attempts && current.status === 'PENDING'; attempt++) {
    await sleep(polling.delayMs)
    current = await fetchTransaction(current.id)
  }
  return current
}

export const loadAcceptance = createAsyncThunk('checkout/loadAcceptance', fetchAcceptance)

export interface CheckoutDetails {
  card: CardInput
  installments: number
  customer: Customer
  delivery: DeliveryAddress
}

/** Step 2 -> 3: tokenizes the card and prices the order. */
export const submitDetails = createAsyncThunk<
  { card: TokenizedCard; quote: Quote },
  CheckoutDetails,
  ThunkConfig
>('checkout/submitDetails', async ({ card, installments }, { getState }) => {
  const { lines } = getState().checkout
  if (lines.length === 0) throw new Error('There are no products to pay')
  const [tokenized, quote] = await Promise.all([
    tokenizeCard(card, installments),
    fetchQuote(lines),
  ])
  return { card: tokenized, quote }
})

/**
 * Step 3 -> 4: creates the PENDING transaction, pays it and waits for the
 * final status. It is also what resumes a payment after a page refresh: a
 * transaction that was already sent to payment answers 409 and is only read.
 */
export const pay = createAsyncThunk<Transaction, void, ThunkConfig>(
  'checkout/pay',
  async (_, { getState, dispatch }) => {
    const { checkout } = getState()
    const { lines, card } = checkout
    let transactionId = checkout.transactionId

    const finish = async (transaction: Transaction): Promise<Transaction> => {
      const settled = await waitForFinalStatus(transaction)
      // The cart was bought: it starts empty for the next purchase.
      if (settled.status === 'APPROVED' && checkout.source === 'cart') dispatch(cartCleared())
      return settled
    }

    if (!transactionId) {
      if (lines.length === 0) throw new Error('There are no products to pay')
      const created = await createTransaction({
        lines,
        customer: checkout.customer,
        delivery: checkout.delivery,
      })
      transactionId = created.id
      dispatch(checkoutSlice.actions.transactionCreated(transactionId))
    }

    if (!card) return finish(await fetchTransaction(transactionId))

    const acceptance = checkout.acceptance ?? (await fetchAcceptance())
    try {
      return await finish(await payTransaction(transactionId, card, acceptance))
    } catch (error) {
      if (error instanceof ApiError && error.code === 'CONFLICT') {
        return finish(await fetchTransaction(transactionId))
      }
      throw error
    }
  },
)

const checkoutSlice = createSlice({
  name: 'checkout',
  initialState: initialCheckoutState,
  reducers: {
    checkoutStarted(state, action: PayloadAction<{ lines: CartLine[]; source: CheckoutSource }>) {
      return {
        ...initialCheckoutState,
        // Contact data of a previous purchase is kept to save typing.
        customer: state.customer,
        delivery: state.delivery,
        acceptance: state.acceptance,
        step: 'details',
        lines: action.payload.lines,
        source: action.payload.source,
      }
    },
    detailsReopened(state) {
      state.step = 'details'
      state.card = null
      state.error = null
    },
    transactionCreated(state, action: PayloadAction<string>) {
      state.transactionId = action.payload
    },
    checkoutClosed(state) {
      return {
        ...initialCheckoutState,
        customer: state.customer,
        delivery: state.delivery,
        acceptance: state.acceptance,
      }
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadAcceptance.fulfilled, (state, action) => {
        state.acceptance = action.payload
      })
      .addCase(submitDetails.pending, (state, action) => {
        state.status = 'loading'
        state.error = null
        state.customer = action.meta.arg.customer
        state.delivery = action.meta.arg.delivery
      })
      .addCase(submitDetails.fulfilled, (state, action) => {
        state.status = 'idle'
        state.card = action.payload.card
        state.quote = action.payload.quote
        state.step = 'summary'
      })
      .addCase(submitDetails.rejected, (state, action) => {
        state.status = 'idle'
        state.error = action.error.message ?? 'Your card could not be verified'
      })
      .addCase(pay.pending, (state) => {
        state.status = 'loading'
        state.error = null
        state.step = 'processing'
      })
      .addCase(pay.fulfilled, (state, action) => {
        state.status = 'idle'
        state.transaction = action.payload
        state.step = 'result'
        // The token is single use; nothing about the card is needed anymore.
        state.card = null
      })
      .addCase(pay.rejected, (state, action) => {
        state.status = 'idle'
        state.error = action.error.message ?? 'The payment could not be processed'
        state.step = state.transaction ? 'result' : 'summary'
      })
  },
})

export const { checkoutStarted, detailsReopened, checkoutClosed } = checkoutSlice.actions
export const checkoutReducer = checkoutSlice.reducer
