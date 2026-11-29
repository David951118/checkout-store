import * as gatewayApi from '../api/gatewayApi'
import { ApiError } from '../api/http'
import * as storeApi from '../api/storeApi'
import {
  aCard,
  aCatalog,
  aCustomer,
  aDelivery,
  aProduct,
  aQuote,
  aTransaction,
  anAcceptance,
  atSummary,
  createTestStore,
} from '../test/fixtures'
import { createPersistedStore } from './index'
import { filtersChanged, loadProducts, pageChanged } from './catalogSlice'
import {
  checkoutClosed,
  checkoutStarted,
  detailsReopened,
  initialCheckoutState,
  loadAcceptance,
  pay,
  polling,
  submitDetails,
} from './checkoutSlice'
import { STORAGE_KEY, loadState, saveState } from './persistence'

jest.mock('../api/storeApi')
jest.mock('../api/gatewayApi')

const api = jest.mocked(storeApi)
const gateway = jest.mocked(gatewayApi)

const details = {
  card: { number: '4242 4242 4242 4242', holder: 'Ada Lovelace', expiry: '08/30', cvc: '123' },
  installments: 1,
  customer: aCustomer,
  delivery: aDelivery,
}

beforeEach(() => {
  jest.resetAllMocks()
  polling.delayMs = 0
  polling.attempts = 3
})

describe('catalog', () => {
  it('loads the products for the current filters', async () => {
    api.fetchProducts.mockResolvedValue(aCatalog())
    const store = createTestStore()

    await store.dispatch(loadProducts())

    expect(store.getState().catalog).toMatchObject({ status: 'idle', catalog: aCatalog() })
    expect(api.fetchProducts).toHaveBeenCalledWith(store.getState().catalog.filters)
  })

  it('keeps the error when the request fails', async () => {
    api.fetchProducts.mockRejectedValue(new ApiError(0, 'No connection'))
    const store = createTestStore()

    await store.dispatch(loadProducts())

    expect(store.getState().catalog).toMatchObject({ status: 'failed', error: 'No connection' })
  })

  it('goes back to the first page when a filter changes', () => {
    const store = createTestStore()

    store.dispatch(pageChanged(3))
    expect(store.getState().catalog.filters.page).toBe(3)

    store.dispatch(filtersChanged({ category: 'audio' }))
    expect(store.getState().catalog.filters).toMatchObject({ page: 1, category: 'audio' })
  })

  it('ignores the answer of an outdated request', async () => {
    let resolveFirst: (catalog: ReturnType<typeof aCatalog>) => void = () => {}
    api.fetchProducts
      .mockReturnValueOnce(new Promise((resolve) => (resolveFirst = resolve)))
      .mockResolvedValueOnce(aCatalog({ totalItems: 99 }))
    const store = createTestStore()

    const first = store.dispatch(loadProducts())
    await store.dispatch(loadProducts())
    resolveFirst(aCatalog({ totalItems: 1 }))
    await first

    expect(store.getState().catalog.catalog?.totalItems).toBe(99)
  })

  it('ignores the failure of an outdated request', async () => {
    let rejectFirst: (error: Error) => void = () => {}
    api.fetchProducts
      .mockReturnValueOnce(new Promise((_, reject) => (rejectFirst = reject)))
      .mockResolvedValueOnce(aCatalog())
    const store = createTestStore()

    const first = store.dispatch(loadProducts())
    await store.dispatch(loadProducts())
    rejectFirst(new Error('late failure'))
    await first

    expect(store.getState().catalog.status).toBe('idle')
  })
})

describe('checkout steps', () => {
  it('starts a checkout keeping the contact data of a previous purchase', () => {
    const store = createTestStore({ customer: aCustomer, delivery: aDelivery, card: aCard })

    store.dispatch(checkoutStarted({ product: aProduct(), quantity: 2 }))

    expect(store.getState().checkout).toMatchObject({
      step: 'details',
      product: aProduct(),
      quantity: 2,
      customer: aCustomer,
      card: null,
      transactionId: null,
    })
  })

  it('tokenizes the card and prices the order', async () => {
    gateway.tokenizeCard.mockResolvedValue(aCard)
    api.fetchQuote.mockResolvedValue(aQuote)
    const store = createTestStore({ step: 'details', product: aProduct(), quantity: 2 })

    await store.dispatch(submitDetails(details))

    expect(gateway.tokenizeCard).toHaveBeenCalledWith(details.card, 1)
    expect(api.fetchQuote).toHaveBeenCalledWith('product-1', 2)
    expect(store.getState().checkout).toMatchObject({
      step: 'summary',
      card: aCard,
      quote: aQuote,
      customer: aCustomer,
      delivery: aDelivery,
    })
  })

  it('never puts the card number or the CVC in the state', async () => {
    gateway.tokenizeCard.mockResolvedValue(aCard)
    api.fetchQuote.mockResolvedValue(aQuote)
    const store = createTestStore({ step: 'details', product: aProduct() })

    await store.dispatch(submitDetails(details))

    const serialized = JSON.stringify(store.getState())
    expect(serialized).not.toContain('4242 4242 4242 4242')
    expect(serialized).not.toContain('4242424242424242')
    expect(serialized).not.toContain('"cvc"')
  })

  it('stays on the form when the card cannot be tokenized', async () => {
    gateway.tokenizeCard.mockRejectedValue(new ApiError(422, 'Card not allowed'))
    api.fetchQuote.mockResolvedValue(aQuote)
    const store = createTestStore({ step: 'details', product: aProduct() })

    await store.dispatch(submitDetails(details))

    expect(store.getState().checkout).toMatchObject({
      step: 'details',
      error: 'Card not allowed',
      card: null,
    })
  })

  it('requires a product to submit the details', async () => {
    const store = createTestStore({ step: 'details' })

    await store.dispatch(submitDetails(details))

    expect(store.getState().checkout.error).toBe('There is no product selected')
  })

  it('drops the card token when going back to edit', () => {
    const store = createTestStore(atSummary({ error: 'old' }))

    store.dispatch(detailsReopened())

    expect(store.getState().checkout).toMatchObject({ step: 'details', card: null, error: null })
  })

  it('closes the checkout keeping only the contact data', () => {
    const store = createTestStore(atSummary({ transactionId: 'transaction-1' }))

    store.dispatch(checkoutClosed())

    expect(store.getState().checkout).toEqual({
      ...initialCheckoutState,
      customer: aCustomer,
      delivery: aDelivery,
      acceptance: anAcceptance,
    })
  })

  it('loads the acceptance tokens', async () => {
    gateway.fetchAcceptance.mockResolvedValue(anAcceptance)
    const store = createTestStore()

    await store.dispatch(loadAcceptance())

    expect(store.getState().checkout.acceptance).toEqual(anAcceptance)
  })
})

describe('pay', () => {
  it('creates the transaction, pays it and shows the result', async () => {
    api.createTransaction.mockResolvedValue(aTransaction({ status: 'PENDING' }))
    api.payTransaction.mockResolvedValue(aTransaction())
    const store = createTestStore(atSummary())

    const promise = store.dispatch(pay())
    expect(store.getState().checkout.step).toBe('processing')
    await promise

    expect(api.createTransaction).toHaveBeenCalledWith({
      productId: 'product-1',
      quantity: 2,
      customer: aCustomer,
      delivery: aDelivery,
    })
    expect(api.payTransaction).toHaveBeenCalledWith('transaction-1', aCard, anAcceptance)
    expect(store.getState().checkout).toMatchObject({
      step: 'result',
      transactionId: 'transaction-1',
      transaction: aTransaction(),
      card: null,
    })
  })

  it('fetches the acceptance tokens when they were lost in a refresh', async () => {
    gateway.fetchAcceptance.mockResolvedValue(anAcceptance)
    api.createTransaction.mockResolvedValue(aTransaction())
    api.payTransaction.mockResolvedValue(aTransaction())
    const store = createTestStore(atSummary({ acceptance: null }))

    await store.dispatch(pay())

    expect(api.payTransaction).toHaveBeenCalledWith('transaction-1', aCard, anAcceptance)
  })

  it('polls while the gateway has not decided', async () => {
    api.createTransaction.mockResolvedValue(aTransaction({ status: 'PENDING' }))
    api.payTransaction.mockResolvedValue(aTransaction({ status: 'PENDING' }))
    api.fetchTransaction
      .mockResolvedValueOnce(aTransaction({ status: 'PENDING' }))
      .mockResolvedValueOnce(aTransaction({ status: 'DECLINED' }))
    const store = createTestStore(atSummary())

    await store.dispatch(pay())

    expect(api.fetchTransaction).toHaveBeenCalledTimes(2)
    expect(store.getState().checkout.transaction?.status).toBe('DECLINED')
  })

  it('gives up polling and shows the payment as pending', async () => {
    api.createTransaction.mockResolvedValue(aTransaction({ status: 'PENDING' }))
    api.payTransaction.mockResolvedValue(aTransaction({ status: 'PENDING' }))
    api.fetchTransaction.mockResolvedValue(aTransaction({ status: 'PENDING' }))
    const store = createTestStore(atSummary())

    await store.dispatch(pay())

    expect(api.fetchTransaction).toHaveBeenCalledTimes(3)
    expect(store.getState().checkout).toMatchObject({
      step: 'result',
      transaction: { status: 'PENDING' },
    })
  })

  it('resumes after a refresh without creating or charging twice', async () => {
    api.payTransaction.mockRejectedValue(new ApiError(409, 'Already sent', 'CONFLICT'))
    api.fetchTransaction.mockResolvedValue(aTransaction())
    const store = createTestStore(atSummary({ step: 'processing', transactionId: 'transaction-1' }))

    await store.dispatch(pay())

    expect(api.createTransaction).not.toHaveBeenCalled()
    expect(api.fetchTransaction).toHaveBeenCalledWith('transaction-1')
    expect(store.getState().checkout).toMatchObject({
      step: 'result',
      transaction: { status: 'APPROVED' },
    })
  })

  it('only reads the transaction when the card token is gone', async () => {
    api.fetchTransaction.mockResolvedValue(aTransaction())
    const store = createTestStore(
      atSummary({ step: 'result', card: null, transactionId: 'transaction-1' }),
    )

    await store.dispatch(pay())

    expect(api.payTransaction).not.toHaveBeenCalled()
    expect(store.getState().checkout.transaction).toEqual(aTransaction())
  })

  it('goes back to the summary when the order cannot be created', async () => {
    api.createTransaction.mockRejectedValue(
      new ApiError(409, 'Only 1 unit left in stock', 'INSUFFICIENT_STOCK'),
    )
    const store = createTestStore(atSummary())

    await store.dispatch(pay())

    expect(api.payTransaction).not.toHaveBeenCalled()
    expect(store.getState().checkout).toMatchObject({
      step: 'summary',
      error: 'Only 1 unit left in stock',
      transactionId: null,
    })
  })

  it('keeps the transaction id when the payment request fails, to retry safely', async () => {
    api.createTransaction.mockResolvedValue(aTransaction({ status: 'PENDING' }))
    api.payTransaction.mockRejectedValue(new ApiError(0, 'No connection'))
    const store = createTestStore(atSummary())

    await store.dispatch(pay())

    expect(store.getState().checkout).toMatchObject({
      step: 'summary',
      error: 'No connection',
      transactionId: 'transaction-1',
      card: aCard,
    })
  })

  it('stays on the result when refreshing the status fails', async () => {
    api.fetchTransaction.mockRejectedValue(new ApiError(0, 'No connection'))
    const store = createTestStore(
      atSummary({
        step: 'result',
        card: null,
        transactionId: 'transaction-1',
        transaction: aTransaction({ status: 'PENDING' }),
      }),
    )

    await store.dispatch(pay())

    expect(store.getState().checkout).toMatchObject({ step: 'result', error: 'No connection' })
  })

  it('requires a product to create the transaction', async () => {
    const store = createTestStore(atSummary({ product: null }))

    await store.dispatch(pay())

    expect(store.getState().checkout.error).toBe('There is no product selected')
  })
})

describe('persistence', () => {
  it('restores the checkout after a refresh', () => {
    const before = createTestStore(atSummary({ transactionId: 'transaction-1' })).getState()

    saveState(before)
    const restored = loadState()

    expect(restored?.checkout).toEqual({ ...before.checkout, acceptance: null })
    expect(restored?.catalog.filters).toEqual(before.catalog.filters)
  })

  it('does not persist transient state', () => {
    saveState(createTestStore(atSummary({ status: 'loading', error: 'boom' })).getState())

    const raw = localStorage.getItem(STORAGE_KEY) ?? ''
    expect(raw).not.toContain('acceptance')
    expect(raw).not.toContain('boom')
    expect(raw).not.toContain('loading')
  })

  it('mirrors every change of the store to localStorage', () => {
    const store = createPersistedStore()

    store.dispatch(checkoutStarted({ product: aProduct(), quantity: 3 }))

    expect(createPersistedStore().getState().checkout).toMatchObject({
      step: 'details',
      quantity: 3,
      product: aProduct(),
    })
  })

  it('starts clean when nothing was saved or the data is corrupt', () => {
    expect(loadState()).toBeUndefined()

    localStorage.setItem(STORAGE_KEY, '{not json')
    expect(loadState()).toBeUndefined()

    localStorage.setItem(STORAGE_KEY, JSON.stringify({ checkout: { step: 'hacked' } }))
    expect(loadState()).toBeUndefined()
  })

  it.each([
    ['a summary without the card token', atSummary({ card: null })],
    ['a result without the transaction', atSummary({ step: 'result' })],
    ['a payment with nothing to resume', atSummary({ step: 'processing', card: null })],
    ['a form without a product', atSummary({ step: 'details', product: null })],
  ])('falls back to the product page for %s', (_name, checkout) => {
    saveState(createTestStore(checkout).getState())

    expect(loadState()?.checkout).toEqual({
      ...initialCheckoutState,
      customer: aCustomer,
      delivery: aDelivery,
    })
  })

  it('keeps working when the storage is not available', () => {
    const blocked = {
      getItem: () => {
        throw new Error('blocked')
      },
      setItem: () => {
        throw new Error('quota')
      },
    } as unknown as Storage

    expect(() => saveState(createTestStore().getState(), blocked)).not.toThrow()
    expect(loadState(blocked)).toBeUndefined()
  })
})
