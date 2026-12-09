import { fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { Provider } from 'react-redux'
import { App } from './App'
import * as gatewayApi from './api/gatewayApi'
import { ApiError } from './api/http'
import * as storeApi from './api/storeApi'
import { Backdrop } from './components/Backdrop'
import { CardBrandLogo } from './components/CardBrandLogo'
import { ProductImage } from './components/ProductImage'
import { createPersistedStore } from './store'
import { polling } from './store/checkoutSlice'
import {
  aCard,
  aCatalog,
  aLine,
  aMouse,
  aProduct,
  aQuote,
  aTransaction,
  anAcceptance,
  atSummary,
  renderWithStore,
} from './test/fixtures'
import type { Quote } from './types'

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

const orderLines = (dialog: HTMLElement) =>
  within(dialog).getByRole('list', { name: 'Products in this order' })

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
    const card = within(screen.getByRole('article'))
    const add = card.getByRole('button', { name: 'Add one unit' })
    const remove = card.getByRole('button', { name: 'Remove one unit' })
    expect(remove).toBeDisabled()

    await user.click(add)
    expect(add).toBeDisabled()
    expect(card.getByRole('status')).toHaveTextContent('2')

    await user.click(remove)
    expect(card.getByRole('status')).toHaveTextContent('1')
  })

  it('opens with the store banner and how many products there are', async () => {
    renderWithStore(<App />)

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Gear up. Jack in.')
    expect(screen.getByRole('link', { name: 'Shop the gear' })).toHaveAttribute('href', '#catalog')
    expect(await screen.findByText('3 products')).toBeInTheDocument()
  })

  it('counts a single product in singular', async () => {
    api.fetchProducts.mockResolvedValue(aCatalog({ items: [aProduct()], totalItems: 1 }))
    renderWithStore(<App />)

    expect(await screen.findByText('1 product')).toBeInTheDocument()
  })

  it('filters, sorts and paginates through the API', async () => {
    const user = userEvent.setup()
    api.fetchProducts.mockResolvedValue(aCatalog({ totalPages: 3 }))
    const { store } = renderWithStore(<App />)
    await screen.findByText('Aura Wireless Headphones')

    const categories = within(screen.getByRole('group', { name: 'Category' }))
    expect(categories.getByRole('button', { name: 'All' })).toHaveAttribute('aria-pressed', 'true')
    await user.click(categories.getByRole('button', { name: 'audio' }))
    expect(categories.getByRole('button', { name: 'audio' })).toHaveAttribute('aria-pressed', 'true')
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
    expect(orderLines(form)).toHaveTextContent('2 × Aura Wireless Headphones')
    await fillForm(user)
    expect(screen.getByLabelText('Card number')).toHaveValue('4242 4242 4242 4242')
    expect(screen.getByLabelText('Expiry (MM/YY)')).toHaveValue('08/40')
    expect(within(form).getByRole('img', { name: 'Visa' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Continue to summary' }))

    // 3. Summary
    const summary = await screen.findByRole('dialog', { name: 'Payment summary' })
    expect(orderLines(summary)).toHaveTextContent(/2 × Aura Wireless Headphones.*699\.800/)
    expect(within(summary).getByText('Products').nextSibling).toHaveTextContent(/699\.800/)
    expect(within(summary).getByText('IVA (19%)').nextSibling).toHaveTextContent(/132\.962/)
    expect(within(summary).getByText('Base fee').nextSibling).toHaveTextContent(/2\.500/)
    expect(within(summary).getByText('Delivery fee').nextSibling).toHaveTextContent(/8\.000/)
    expect(within(summary).getByText('Total').nextSibling).toHaveTextContent(/843\.262/)
    expect(within(summary).getByText(/Card ending in 4242/)).toBeInTheDocument()
    await user.click(within(summary).getByRole('button', { name: /^Pay / }))

    // 4. Final status
    const result = await screen.findByRole('dialog', { name: 'Payment approved' })
    expect(within(result).getByText('ORD-1-ABC')).toBeInTheDocument()
    expect(within(result).getByText('VISA ending in 4242')).toBeInTheDocument()
    expect(orderLines(result)).toHaveTextContent('2 × Aura Wireless Headphones')
    expect(api.createTransaction).toHaveBeenCalledWith(
      expect.objectContaining({ lines: [aLine(2)] }),
    )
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
    renderWithStore(<App />, { step: 'details', lines: [aLine(1)] })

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
    renderWithStore(<App />, { step: 'details', lines: [aLine(1)] })

    const terms = await screen.findByRole('link', { name: 'terms and conditions' })
    await waitFor(() => expect(terms).toHaveAttribute('href', anAcceptance.termsUrl))
    expect(terms).toHaveAttribute('rel', 'noopener noreferrer')
  })

  it('shows why the card was rejected and keeps the form open', async () => {
    const user = userEvent.setup()
    gateway.tokenizeCard.mockRejectedValue(new ApiError(422, 'Card not allowed'))
    api.fetchQuote.mockResolvedValue(aQuote)
    renderWithStore(<App />, { step: 'details', lines: [aLine(1)] })

    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Continue to summary' }))

    expect(await screen.findByText('Card not allowed')).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Payment and delivery' })).toBeInTheDocument()
  })

  it('closes the form with the close button', async () => {
    const user = userEvent.setup()
    const { store } = renderWithStore(<App />, { step: 'details', lines: [aLine(1)] })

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

  describe('VAT in the summary', () => {
    // 19% of the products: 10.000,00 -> 1.900,00. The API computes it, and the total.
    const quoteWithVat = {
      ...aQuote,
      amountInCents: 10_000_00,
      vatInCents: 1_900_00,
      baseFeeInCents: 2_500_00,
      deliveryFeeInCents: 8_000_00,
      totalInCents: 22_400_00,
    }
    const rowLabels = (dialog: HTMLElement) =>
      within(dialog)
        .getAllByRole('term')
        .map((term) => term.textContent)

    it('shows the VAT the API returns in its own row, after the products', () => {
      renderWithStore(<App />, atSummary({ quote: quoteWithVat }))

      const summary = screen.getByRole('dialog', { name: 'Payment summary' })
      expect(within(summary).getByText('IVA (19%)').nextSibling).toHaveTextContent(/^\$\s1\.900$/)
      expect(rowLabels(summary)).toEqual([
        'Products',
        'IVA (19%)',
        'Base fee',
        'Delivery fee',
        'Total',
      ])
    })

    it('charges the total of the API, which includes the VAT', () => {
      renderWithStore(<App />, atSummary({ quote: quoteWithVat }))

      const summary = screen.getByRole('dialog', { name: 'Payment summary' })
      expect(within(summary).getByText('Total').nextSibling).toHaveTextContent(/^\$\s22\.400$/)
      expect(within(summary).getByRole('button', { name: /^Pay / })).toHaveTextContent(
        /^Pay \$\s22\.400$/,
      )
    })

    it('does not add the VAT on its own: it shows whatever the API returns', () => {
      const quote = { ...quoteWithVat, vatInCents: 1_234_00, totalInCents: 99_999_00 }
      renderWithStore(<App />, atSummary({ quote }))

      const summary = screen.getByRole('dialog', { name: 'Payment summary' })
      expect(within(summary).getByText('IVA (19%)').nextSibling).toHaveTextContent(/^\$\s1\.234$/)
      expect(within(summary).getByText('Total').nextSibling).toHaveTextContent(/^\$\s99\.999$/)
    })

    it('shows no VAT, and never NaN, for a quote saved before the VAT existed', () => {
      const { vatInCents: _vatInCents, ...oldQuote } = aQuote
      renderWithStore(<App />, atSummary({ quote: oldQuote as Quote }))

      const summary = screen.getByRole('dialog', { name: 'Payment summary' })
      expect(within(summary).getByText('IVA (19%)').nextSibling).toHaveTextContent(/^\$\s0$/)
      expect(summary).not.toHaveTextContent('NaN')
    })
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
    expect(orderLines(form)).toHaveTextContent('1 × Aura Wireless Headphones')
  })

  it('keeps the cart after a refresh', async () => {
    const user = userEvent.setup()
    const first = render(
      <Provider store={createPersistedStore()}>
        <App />
      </Provider>,
    )
    await screen.findByText('Aura Wireless Headphones')
    await user.click(screen.getByRole('button', { name: 'Add Aura Wireless Headphones to cart' }))
    first.unmount()

    render(
      <Provider store={createPersistedStore()}>
        <App />
      </Provider>,
    )

    expect(screen.getByRole('button', { name: 'Open cart, 1 item' })).toBeInTheDocument()
  })
})

describe('cart', () => {
  it('adds products from the catalog and counts the units', async () => {
    const user = userEvent.setup()
    const { store } = renderWithStore(<App />)
    const card = within((await screen.findByText('Aura Wireless Headphones')).closest('article')!)

    expect(screen.getByRole('button', { name: 'Open cart, 0 items' })).toBeInTheDocument()
    await user.click(card.getByRole('button', { name: 'Add one unit' }))
    await user.click(card.getByRole('button', { name: /Add Aura .* to cart/ }))
    await user.click(screen.getByRole('button', { name: 'Add Glide Gaming Mouse to cart' }))

    expect(screen.getByRole('button', { name: 'Open cart, 3 items' })).toHaveTextContent('3')
    expect(screen.getByText('1 × Glide Gaming Mouse added to your cart')).toBeInTheDocument()
    expect(store.getState().cart.lines).toEqual([aLine(2), aLine(1, aMouse())])
  })

  it('lets the customer change quantities and remove products', async () => {
    const user = userEvent.setup()
    renderWithStore(<App />, {}, [aLine(1), aLine(1, aMouse())])

    await user.click(screen.getByRole('button', { name: 'Open cart, 2 items' }))
    const cart = within(await screen.findByRole('dialog', { name: 'Your cart' }))
    expect(cart.getByText('Subtotal').nextSibling).toHaveTextContent(/449\.800/)

    const headphones = within(cart.getByRole('group', { name: /Quantity of Aura/ }))
    await user.click(headphones.getByRole('button', { name: 'Add one unit' }))
    expect(headphones.getByRole('status')).toHaveTextContent('2')
    expect(cart.getByText('Subtotal').nextSibling).toHaveTextContent(/799\.700/)

    await user.click(cart.getByRole('button', { name: 'Remove Glide Gaming Mouse from cart' }))
    expect(cart.queryByText('Glide Gaming Mouse')).not.toBeInTheDocument()
    expect(cart.getByText('Subtotal').nextSibling).toHaveTextContent(/699\.800/)

    await user.click(cart.getByRole('button', { name: /Remove Aura .* from cart/ }))
    expect(cart.getByText('Your cart is empty.')).toBeInTheDocument()

    await user.click(cart.getByRole('button', { name: 'Browse the gear' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('closes with the keep shopping button', async () => {
    const user = userEvent.setup()
    const { store } = renderWithStore(<App />, {}, [aLine(1)])

    await user.click(screen.getByRole('button', { name: 'Open cart, 1 item' }))
    await user.click(await screen.findByRole('button', { name: 'Keep shopping' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(store.getState().cart.lines).toEqual([aLine(1)])
  })

  it('pays every product of the cart in one purchase and empties it', async () => {
    const user = userEvent.setup()
    const lines = [aLine(2), aLine(1, aMouse())]
    const items = [
      ...aQuote.items,
      {
        productId: 'product-3',
        productName: 'Glide Gaming Mouse',
        unitPriceInCents: 9_990_000,
        quantity: 1,
      },
    ]
    gateway.tokenizeCard.mockResolvedValue(aCard)
    api.fetchQuote.mockResolvedValue({ ...aQuote, items, amountInCents: 79_970_000 })
    api.createTransaction.mockResolvedValue(aTransaction({ status: 'PENDING' }))
    api.payTransaction.mockResolvedValue(aTransaction({ items }))
    const { store } = renderWithStore(<App />, {}, lines)

    await user.click(screen.getByRole('button', { name: 'Open cart, 3 items' }))
    const cart = await screen.findByRole('dialog', { name: 'Your cart' })
    await user.click(within(cart).getByRole('button', { name: 'Pay with credit card' }))

    const form = await screen.findByRole('dialog', { name: 'Payment and delivery' })
    expect(orderLines(form)).toHaveTextContent('2 × Aura Wireless Headphones')
    expect(orderLines(form)).toHaveTextContent('1 × Glide Gaming Mouse')
    await fillForm(user)
    await user.click(screen.getByRole('button', { name: 'Continue to summary' }))

    const summary = await screen.findByRole('dialog', { name: 'Payment summary' })
    expect(api.fetchQuote).toHaveBeenCalledWith(lines)
    expect(within(orderLines(summary)).getAllByRole('listitem')).toHaveLength(2)
    expect(within(summary).getByText('Products').nextSibling).toHaveTextContent(/799\.700/)
    await user.click(within(summary).getByRole('button', { name: /^Pay / }))

    const result = await screen.findByRole('dialog', { name: 'Payment approved' })
    expect(orderLines(result)).toHaveTextContent('1 × Glide Gaming Mouse')
    expect(api.createTransaction).toHaveBeenCalledWith(expect.objectContaining({ lines }))
    expect(store.getState().cart.lines).toEqual([])

    await user.click(within(result).getByRole('button', { name: 'Back to store' }))
    expect(screen.getByRole('button', { name: 'Open cart, 0 items' })).toBeInTheDocument()
  })
})

describe('product detail', () => {
  const openDetail = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(
      await screen.findByRole('button', { name: 'View details of Aura Wireless Headphones' }),
    )
    return within(await screen.findByRole('dialog', { name: 'Aura Wireless Headphones' }))
  }

  it('shows the description, the price and the units available', async () => {
    const user = userEvent.setup()
    renderWithStore(<App />)

    const detail = await openDetail(user)

    expect(detail.getByText('Noise cancelling headphones')).toBeInTheDocument()
    expect(detail.getByText(/349\.900/)).toBeInTheDocument()
    expect(detail.getByText('12 in stock')).toBeInTheDocument()

    await user.click(detail.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('adds the chosen quantity to the cart', async () => {
    const user = userEvent.setup()
    const { store } = renderWithStore(<App />)

    const detail = await openDetail(user)
    await user.click(detail.getByRole('button', { name: 'Add one unit' }))
    await user.click(detail.getByRole('button', { name: 'Add to cart' }))

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    expect(store.getState().cart.lines).toEqual([aLine(2)])
  })

  it('starts the payment of that product without touching the cart', async () => {
    const user = userEvent.setup()
    const { store } = renderWithStore(<App />, {}, [aLine(1, aMouse())])

    const detail = await openDetail(user)
    await user.click(detail.getByRole('button', { name: 'Pay with credit card' }))

    const form = await screen.findByRole('dialog', { name: 'Payment and delivery' })
    expect(orderLines(form)).toHaveTextContent('1 × Aura Wireless Headphones')
    expect(store.getState().checkout.source).toBe('product')
    expect(store.getState().cart.lines).toEqual([aLine(1, aMouse())])
  })

  it('does not sell a sold out product', async () => {
    const user = userEvent.setup()
    renderWithStore(<App />)

    await user.click(
      await screen.findByRole('button', { name: 'View details of Snap Instant Camera' }),
    )
    const detail = within(await screen.findByRole('dialog', { name: 'Snap Instant Camera' }))

    expect(detail.getByRole('button', { name: 'Pay with credit card' })).toBeDisabled()
    expect(detail.getByRole('button', { name: 'Add to cart' })).toBeDisabled()
  })
})

describe('ProductImage', () => {
  it('asks the photo host for the sizes each screen needs', () => {
    const { container } = render(
      <ProductImage url="https://images.unsplash.com/photo-1" width={480} sizes="50vw" />,
    )
    const image = container.querySelector('img')!

    expect(image).toHaveAttribute('src', expect.stringContaining('photo-1?auto=format'))
    expect(image).toHaveAttribute('srcset', expect.stringContaining('w=960&h=720&q=70 960w'))
    expect(image).toHaveAttribute('loading', 'lazy')
    expect(image).toHaveAttribute('alt', '')
  })

  it('falls back to a placeholder when the photo cannot be loaded', () => {
    const { container } = render(
      <ProductImage url="https://images.unsplash.com/photo-gone" width={480} sizes="50vw" eager />,
    )
    const image = container.querySelector('img')!
    expect(image).toHaveAttribute('loading', 'eager')

    fireEvent.error(image)

    expect(image).toHaveAttribute('src', '/images/placeholder.svg')
    expect(image).not.toHaveAttribute('srcset')
  })

  it('uses other image urls as they are', () => {
    const { container } = render(<ProductImage url="/local.png" width={480} sizes="50vw" />)
    const image = container.querySelector('img')!

    expect(image).toHaveAttribute('src', '/local.png')
    expect(image).not.toHaveAttribute('srcset')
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

    expect(screen.getByTestId('backdrop')).toHaveClass('backdrop--sheet')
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
