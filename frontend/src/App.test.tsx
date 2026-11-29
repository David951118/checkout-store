import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { App } from './App'
import * as gatewayApi from './api/gatewayApi'
import { ApiError } from './api/http'
import * as storeApi from './api/storeApi'
import { Backdrop } from './components/Backdrop'
import { CardBrandLogo } from './components/CardBrandLogo'
import { createPersistedStore } from './store'
import { polling } from './store/checkoutSlice'
import {
  aCard,
  aCatalog,
  aProduct,
  aQuote,
  aTransaction,
  anAcceptance,
  atSummary,
  renderWithStore,
} from './test/fixtures'

jest.mock('./api/storeApi')
jest.mock('./api/gatewayApi')

const api = jest.mocked(storeApi)
const gateway = jest.mocked(gatewayApi)

beforeEach(() => {
  jest.resetAllMocks()
  polling.delayMs = 0
  polling.attempts = 2
  api.fetchProducts.mockResolvedValue(aCatalog())
  gateway.fetchAcceptance.mockResolvedValue(anAcceptance)
})

const fillForm = async (user: ReturnType<typeof userEvent.setup>) => {
  await user.type(screen.getByLabelText('Card number'), '4242424242424242')
  await user.type(screen.getByLabelText('Name on card'), 'Ada Lovelace')
  await user.type(screen.getByLabelText('Expiry (MM/YY)'), '0840')
  await user.type(screen.getByLabelText('Security code'), '123')
  await user.type(screen.getByLabelText('Full name'), 'Ada Lovelace')
  await user.type(screen.getByLabelText('Email'), 'ada@example.com')
  await user.type(screen.getByLabelText('Phone'), '+573001112233')
  await user.type(screen.getByLabelText('Address'), 'Calle 100 # 15-20')
  await user.type(screen.getByLabelText('City'), 'Bogotá')
  await user.type(screen.getByLabelText('State / Department'), 'Cundinamarca')
  await user.click(screen.getByRole('checkbox', { name: /I accept/ }))
}

describe('product page', () => {
  it('shows the products with price and available units', async () => {
    renderWithStore(<App />)

    const card = (await screen.findByText('Aura Wireless Headphones')).closest('article')!
    expect(within(card).getByText(/349\.900/)).toBeInTheDocument()
    expect(within(card).getByText('12 in stock')).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: /Pay .* with credit card/ })).toBeEnabled()
  })

  it('does not let the customer buy a sold out product', async () => {
    renderWithStore(<App />)

    const card = (await screen.findByText('Snap Instant Camera')).closest('article')!
    expect(within(card).getByText('Sold out')).toBeInTheDocument()
    expect(within(card).getByRole('button', { name: /Pay .* with credit card/ })).toBeDisabled()
  })

  it('limits the quantity to the units in stock', async () => {
    const user = userEvent.setup()
    api.fetchProducts.mockResolvedValue(aCatalog({ items: [aProduct({ stock: 2 })] }))
    renderWithStore(<App />)

    expect(await screen.findByText('Only 2 left')).toBeInTheDocument()
    const add = screen.getByRole('button', { name: 'Add one unit' })
    const remove = screen.getByRole('button', { name: 'Remove one unit' })
    expect(remove).toBeDisabled()

    await user.click(add)
    expect(add).toBeDisabled()
    expect(screen.getByRole('status')).toHaveTextContent('2')

    await user.click(remove)
    expect(screen.getByRole('status')).toHaveTextContent('1')
  })

  it('filters, sorts and paginates through the API', async () => {
    const user = userEvent.setup()
    api.fetchProducts.mockResolvedValue(aCatalog({ totalPages: 3 }))
    const { store } = renderWithStore(<App />)
    await screen.findByText('Aura Wireless Headphones')

    await user.selectOptions(screen.getByLabelText('Category'), 'audio')
    await user.selectOptions(screen.getByLabelText('Sort by'), 'price-desc')
    await user.click(screen.getByLabelText('In stock only'))
    await user.type(screen.getByLabelText('Search products'), 'head')
    await waitFor(() => expect(store.getState().catalog.filters.search).toBe('head'))

    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()
    await user.click(screen.getByRole('button', { name: 'Next' }))

    expect(await screen.findByText('Page 2 of 3')).toBeInTheDocument()
    expect(api.fetchProducts).toHaveBeenLastCalledWith({
      page: 2,
      search: 'head',
      category: 'audio',
      inStock: true,
      sort: 'price-desc',
    })

    await user.click(screen.getByRole('button', { name: 'Previous' }))
    expect(await screen.findByText('Page 1 of 3')).toBeInTheDocument()
  })

  it('offers to retry when the products cannot be loaded', async () => {
    const user = userEvent.setup()
    api.fetchProducts.mockRejectedValueOnce(new ApiError(0, 'No connection'))
    renderWithStore(<App />)

    expect(await screen.findByRole('alert')).toHaveTextContent('No connection')

    await user.click(screen.getByRole('button', { name: 'Try again' }))
    expect(await screen.findByText('Aura Wireless Headphones')).toBeInTheDocument()
  })

  it('says so when no product matches', async () => {
    api.fetchProducts.mockResolvedValue(aCatalog({ items: [], totalItems: 0, totalPages: 0 }))
    renderWithStore(<App />)

    expect(await screen.findByText('No products match your search.')).toBeInTheDocument()
  })
})

describe('checkout flow', () => {
  it('completes a purchase through the five screens', async () => {
    const user = userEvent.setup()
    gateway.tokenizeCard.mockResolvedValue(aCard)
    api.fetchQuote.mockResolvedValue(aQuote)
    api.createTransaction.mockResolvedValue(aTransaction({ status: 'PENDING' }))
    api.payTransaction.mockResolvedValue(aTransaction())
    const { store } = renderWithStore(<App />)

    // 1. Product page
    await screen.findByText('Aura Wireless Headphones')
    await user.click(screen.getAllByRole('button', { name: 'Add one unit' })[0])
    await user.click(screen.getByRole('button', { name: /Pay Aura .* with credit card/ }))

    // 2. Credit card and delivery info
    const form = await screen.findByRole('dialog', { name: 'Payment and delivery' })
    expect(within(form).getByText('2 × Aura Wireless Headphones')).toBeInTheDocument()
    await fillForm(user)
    expect(screen.getByLabelText('Card number')).toHaveValue('4242 4242 4242 4242')
    expect(screen.getByLabelText('Expiry (MM/YY)')).toHaveValue('08/40')
    expect(within(form).getByRole('img', { name: 'Visa' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continue to summary' }))

    // 3. Summary
    const summary = await screen.findByRole('dialog', { name: 'Payment summary' })
    expect(within(summary).getByText(/699\.800/)).toBeInTheDocument()
    expect(within(summary).getByText('Base fee').nextSibling).toHaveTextContent(/2\.500/)
    expect(within(summary).getByText('Delivery fee').nextSibling).toHaveTextContent(/8\.000/)
    expect(within(summary).getByText('Total').nextSibling).toHaveTextContent(/710\.300/)
    expect(within(summary).getByText(/Card ending in 4242/)).toBeInTheDocument()
    await user.click(within(summary).getByRole('button', { name: /^Pay / }))

    // 4. Final status
    const result = await screen.findByRole('dialog', { name: 'Payment approved' })
    expect(within(result).getByText('ORD-1-ABC')).toBeInTheDocument()
    expect(within(result).getByText('VISA ending in 4242')).toBeInTheDocument()
    expect(gateway.tokenizeCard).toHaveBeenCalledWith(
      { number: '4242 4242 4242 4242', holder: 'Ada Lovelace', expiry: '08/40', cvc: '123' },
      1,
    )

    // 5. Back to the product page, with the stock refreshed
    const callsBefore = api.fetchProducts.mock.calls.length
    await user.click(within(result).getByRole('button', { name: 'Back to store' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(api.fetchProducts.mock.calls.length).toBeGreaterThan(callsBefore)
    expect(store.getState().checkout).toMatchObject({ step: 'browsing', transaction: null })
  })

  it('validates the form before leaving the screen', async () => {
    const user = userEvent.setup()
    renderWithStore(<App />, { step: 'details', product: aProduct(), quantity: 1 })

    await user.type(screen.getByLabelText('Card number'), '5555555555554444')
    expect(screen.getByRole('img', { name: 'Mastercard' })).toBeInTheDocument()
    await user.type(screen.getByLabelText('Security code'), '12345')
    expect(screen.getByLabelText('Security code')).toHaveValue('123')
    await user.selectOptions(screen.getByLabelText('Installments'), '12')
    await user.type(screen.getByLabelText('Postal code (optional)'), '110111')
    await user.click(screen.getByRole('button', { name: 'Continue to summary' }))

    expect(screen.getByText('Enter the name printed on the card')).toBeInTheDocument()
    expect(screen.getByText('Enter a valid email')).toBeInTheDocument()
    expect(screen.getByText('You need to accept the terms to continue')).toBeInTheDocument()
    expect(screen.getByLabelText('Email')).toHaveAttribute('aria-invalid', 'true')
    expect(gateway.tokenizeCard).not.toHaveBeenCalled()
  })

  it('links the terms that the customer accepts', async () => {
    renderWithStore(<App />, { step: 'details', product: aProduct() })

    const terms = await screen.findByRole('link', { name: 'terms and conditions' })
    await waitFor(() => expect(terms).toHaveAttribute('href', anAcceptance.termsUrl))
    expect(terms).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('shows why the card was rejected and keeps the form open', async () => {
    const user = userEvent.setup()
    gateway.tokenizeCard.mockRejectedValue(new ApiError(422, 'Card not allowed'))
    api.fetchQuote.mockResolvedValue(aQuote)
    renderWithStore(<App />, { step: 'details', product: aProduct() })

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Continue to summary' }))

    expect(await screen.findByText('Card not allowed')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Payment and delivery' })).toBeInTheDocument()
  })

  it('closes the form with the close button', async () => {
    const user = userEvent.setup()
    const { store } = renderWithStore(<App />, { step: 'details', product: aProduct() })

    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(store.getState().checkout.step).toBe('browsing')
  })

  it('goes back from the summary to edit the details', async () => {
    const user = userEvent.setup()
    renderWithStore(<App />, atSummary({ card: { ...aCard, installments: 6 } }))

    expect(screen.getByText(/6 installments/)).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Edit details' }))

    expect(await screen.findByRole('dialog', { name: 'Payment and delivery' })).toBeInTheDocument()
    // Contact data is kept, the card has to be typed again.
    expect(screen.getByLabelText('Email')).toHaveValue('ada@example.com')
    expect(screen.getByLabelText('Card number')).toHaveValue('')
  })

  it('shows the error on the summary when the payment cannot start', async () => {
    const user = userEvent.setup()
    api.createTransaction.mockRejectedValue(new ApiError(409, 'Only 1 unit left in stock'))
    renderWithStore(<App />, atSummary())

    await user.click(screen.getByRole('button', { name: /^Pay / }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Only 1 unit left in stock')
  })

  it('renders nothing for a summary without a quote', () => {
    renderWithStore(<App />, atSummary({ quote: null }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })
})

describe('final status', () => {
  it.each([
    ['DECLINED', 'Payment declined'],
    ['VOIDED', 'Payment voided'],
    ['ERROR', 'Payment failed'],
  ] as const)('explains a %s payment', (status, title) => {
    renderWithStore(<App />, {
      step: 'result',
      transaction: aTransaction({ status, statusMessage: 'Insufficient funds' }),
    })

    const dialog = screen.getByRole('dialog', { name: title })
    expect(within(dialog).getByText('Insufficient funds')).toBeInTheDocument()
    expect(within(dialog).queryByText('Delivery')).not.toBeInTheDocument()
  })

  it('tells the customer when the product is waiting for restock', () => {
    const transaction = aTransaction()
    transaction.delivery.status = 'BACKORDERED'
    renderWithStore(<App />, { step: 'result', transaction })

    expect(screen.getByText('Waiting for restock')).toBeInTheDocument()
  })

  it('lets the customer check a pending payment again', async () => {
    const user = userEvent.setup()
    api.fetchTransaction.mockResolvedValue(aTransaction())
    renderWithStore(<App />, {
      step: 'result',
      transactionId: 'transaction-1',
      transaction: aTransaction({ status: 'PENDING', cardLastFour: null }),
    })

    expect(screen.getByRole('dialog', { name: 'Payment in progress' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Check status again' }))

    expect(await screen.findByRole('dialog', { name: 'Payment approved' })).toBeInTheDocument()
  })

  it('shows an error when the status cannot be refreshed', async () => {
    const user = userEvent.setup()
    api.fetchTransaction.mockRejectedValue(new ApiError(0, 'No connection'))
    renderWithStore(<App />, {
      step: 'result',
      transactionId: 'transaction-1',
      transaction: aTransaction({ status: 'PENDING' }),
    })

    await user.click(screen.getByRole('button', { name: 'Check status again' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('No connection')
  })
})

describe('resilience to a page refresh', () => {
  it('resumes a payment that was in progress', async () => {
    api.payTransaction.mockRejectedValue(new ApiError(409, 'Already sent', 'CONFLICT'))
    api.fetchTransaction.mockResolvedValue(aTransaction())

    renderWithStore(<App />, atSummary({ step: 'processing', transactionId: 'transaction-1' }))

    expect(await screen.findByRole('dialog', { name: 'Payment approved' })).toBeInTheDocument()
    expect(api.createTransaction).not.toHaveBeenCalled()
  })

  it('shows the processing screen while the payment is resumed', () => {
    api.payTransaction.mockReturnValue(new Promise(() => {}))

    renderWithStore(<App />, atSummary({ step: 'processing', transactionId: 'transaction-1' }))

    expect(screen.getByRole('dialog', { name: 'Processing your payment' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: 'Close' })).not.toBeInTheDocument()
  })

  it('reopens the same screen from localStorage', async () => {
    const user = userEvent.setup()
    const first = render(
      <Provider store={createPersistedStore()}>
        <App />
      </Provider>,
    )
    await screen.findByText('Aura Wireless Headphones')
    await user.click(screen.getByRole('button', { name: /Pay Aura .* with credit card/ }))
    await screen.findByRole('dialog', { name: 'Payment and delivery' })
    first.unmount()

    // "Refresh": a brand new store built from what was persisted.
    render(
      <Provider store={createPersistedStore()}>
        <App />
      </Provider>,
    )

    const form = await screen.findByRole('dialog', { name: 'Payment and delivery' })
    expect(within(form).getByText('1 × Aura Wireless Headphones')).toBeInTheDocument()
  })
})

describe('Backdrop', () => {
  it('closes with Escape or a click outside, not with a click inside', async () => {
    const user = userEvent.setup()
    const onClose = jest.fn()
    render(
      <Backdrop title="Sheet" onClose={onClose}>
        <p>Content</p>
      </Backdrop>,
    )

    expect(document.body).toHaveClass('no-scroll')
    await user.click(screen.getByText('Content'))
    expect(onClose).not.toHaveBeenCalled()

    await user.keyboard('{Enter}')
    expect(onClose).not.toHaveBeenCalled()
    await user.keyboard('{Escape}')
    expect(onClose).toHaveBeenCalledTimes(1)

    await user.click(screen.getByTestId('backdrop'))
    expect(onClose).toHaveBeenCalledTimes(2)
  })

  it('restores the page scroll when it goes away', () => {
    const { unmount } = render(<Backdrop title="Sheet">Content</Backdrop>)

    unmount()

    expect(document.body).not.toHaveClass('no-scroll')
  })
})

describe('CardBrandLogo', () => {
  it('draws the known brands and a placeholder for the rest', () => {
    const { container, rerender } = render(<CardBrandLogo brand="AMEX" />)
    expect(screen.getByRole('img', { name: 'American Express' })).toBeInTheDocument()

    rerender(<CardBrandLogo brand="UNKNOWN" />)
    expect(screen.queryByRole('img')).not.toBeInTheDocument()
    expect(container.querySelector('.card-logo--empty')).toBeInTheDocument()
  })
})
