import { aCard, aCustomer, aDelivery, aLine, aMouse, anAcceptance } from '../test/fixtures'
import { fetchAcceptance, tokenizeCard } from './gatewayApi'
import { ApiError, requestJson } from './http'
import {
  createTransaction,
  fetchProduct,
  fetchProducts,
  fetchQuote,
  fetchTransaction,
  payTransaction,
} from './storeApi'

const fetchMock = jest.fn()

const respond = (status: number, body: unknown) =>
  Promise.resolve({
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  })

const lastCall = () => {
  const [url, init] = fetchMock.mock.calls.at(-1) as [string, RequestInit]
  return { url, init, body: init.body ? JSON.parse(init.body as string) : undefined }
}

beforeEach(() => {
  fetchMock.mockReset()
  globalThis.fetch = fetchMock
})

describe('requestJson', () => {
  it('returns the parsed body', async () => {
    fetchMock.mockReturnValue(respond(200, { hello: 'world' }))

    await expect(requestJson('https://api.test/x')).resolves.toEqual({ hello: 'world' })
  })

  it('fails with the message and the code sent by the API', async () => {
    fetchMock.mockReturnValue(
      respond(409, { statusCode: 409, error: 'CONFLICT', message: 'Already paid' }),
    )

    const error = await requestJson('https://api.test/x').catch((caught: unknown) => caught)

    expect(error).toBeInstanceOf(ApiError)
    expect(error).toMatchObject({ status: 409, code: 'CONFLICT', message: 'Already paid' })
  })

  it('joins the validation messages', async () => {
    fetchMock.mockReturnValue(respond(400, { message: ['email is invalid', 'phone is invalid'] }))

    await expect(requestJson('https://api.test/x')).rejects.toThrow(
      'email is invalid. phone is invalid',
    )
  })

  it('reads the reason of a gateway error', async () => {
    fetchMock.mockReturnValue(respond(422, { error: { type: 'X', reason: 'Card not allowed' } }))

    await expect(requestJson('https://gateway.test/x')).rejects.toMatchObject({
      message: 'Card not allowed',
      code: null,
    })
  })

  it.each([[{ unexpected: true }], [null], ['plain text']])(
    'falls back to a generic message for the body %p',
    async (body) => {
      fetchMock.mockReturnValue(respond(500, body))

      await expect(requestJson('https://api.test/x')).rejects.toThrow('Something went wrong')
    },
  )

  it('survives a body that is not JSON', async () => {
    fetchMock.mockResolvedValue({ ok: false, status: 502, json: () => Promise.reject(new Error()) })

    await expect(requestJson('https://api.test/x')).rejects.toMatchObject({ status: 502 })
  })

  it('explains a network failure', async () => {
    fetchMock.mockRejectedValue(new TypeError('Failed to fetch'))

    await expect(requestJson('https://api.test/x')).rejects.toMatchObject({
      status: 0,
      message: expect.stringContaining('could not reach the server'),
    })
  })
})

describe('store API', () => {
  const filters = { page: 2, search: '', category: '', inStock: false, sort: 'price-desc' as const }

  it('lists products with pagination and sorting', async () => {
    fetchMock.mockReturnValue(respond(200, {}))

    await fetchProducts(filters)

    expect(lastCall().url).toBe(
      'https://api.test/api/products?page=2&limit=8&sortBy=price&order=desc',
    )
  })

  it('sends only the filters that are set', async () => {
    fetchMock.mockReturnValue(respond(200, {}))

    await fetchProducts({ ...filters, search: ' mouse ', category: 'audio', inStock: true })

    const params = new URL(lastCall().url).searchParams
    expect(params.get('search')).toBe('mouse')
    expect(params.get('category')).toBe('audio')
    expect(params.get('inStock')).toBe('true')
  })

  const lines = [aLine(2), aLine(1, aMouse())]
  const items = [
    { productId: 'product-1', quantity: 2 },
    { productId: 'product-3', quantity: 1 },
  ]

  it('prices a cart sending only ids and quantities, never prices', async () => {
    fetchMock.mockReturnValue(respond(200, {}))

    await fetchQuote(lines)

    expect(lastCall().url).toBe('https://api.test/api/quotes')
    expect(lastCall().init.method).toBe('POST')
    expect(lastCall().body).toEqual({ items })
  })

  it('reads a product and a transaction', async () => {
    fetchMock.mockReturnValue(respond(200, {}))

    await fetchProduct('p1')
    expect(lastCall().url).toBe('https://api.test/api/products/p1')
    await fetchTransaction('t1')
    expect(lastCall().url).toBe('https://api.test/api/transactions/t1')
  })

  it('creates a transaction without an empty postal code', async () => {
    fetchMock.mockReturnValue(respond(201, {}))
    const order = { lines, customer: aCustomer, delivery: aDelivery }

    await createTransaction(order)

    const { address, city, region } = aDelivery
    expect(lastCall().init.method).toBe('POST')
    expect(lastCall().body).toEqual({
      items,
      customer: aCustomer,
      delivery: { address, city, region },
    })

    await createTransaction({ ...order, delivery: { ...aDelivery, postalCode: '110111' } })
    expect(lastCall().body.delivery.postalCode).toBe('110111')
  })

  it('pays with the card token, never with card data', async () => {
    fetchMock.mockReturnValue(respond(200, {}))

    // The whole acceptance object is passed in; only its tokens may be sent.
    await payTransaction('t1', aCard, anAcceptance)

    expect(lastCall().url).toBe('https://api.test/api/transactions/t1/payment')
    expect(lastCall().body).toEqual({
      cardToken: 'tok_test_123',
      cardBrand: 'VISA',
      cardLastFour: '4242',
      installments: 1,
      acceptanceToken: 'acceptance-token',
      personalDataAuthToken: 'personal-token',
    })
  })
})

describe('gateway API', () => {
  it('reads the acceptance tokens of the merchant', async () => {
    fetchMock.mockReturnValue(
      respond(200, {
        data: {
          presigned_acceptance: { acceptance_token: 'acc', permalink: 'https://terms' },
          presigned_personal_data_auth: { acceptance_token: 'per', permalink: 'https://data' },
        },
      }),
    )

    await expect(fetchAcceptance()).resolves.toEqual({
      acceptanceToken: 'acc',
      personalDataAuthToken: 'per',
      termsUrl: 'https://terms',
      personalDataUrl: 'https://data',
    })
    expect(lastCall().url).toBe('https://gateway.test/v1/merchants/pub_test_key')
  })

  it('tokenizes the card with the public key', async () => {
    fetchMock.mockReturnValue(
      respond(201, { data: { id: 'tok_test_123', brand: 'VISA', last_four: '4242' } }),
    )

    const card = await tokenizeCard(
      { number: '4242 4242 4242 4242', holder: ' Ada Lovelace ', expiry: '08/30', cvc: '123' },
      3,
    )

    expect(card).toEqual({
      token: 'tok_test_123',
      brand: 'VISA',
      lastFour: '4242',
      holder: 'Ada Lovelace',
      installments: 3,
    })
    expect(lastCall().url).toBe('https://gateway.test/v1/tokens/cards')
    expect(lastCall().init.headers).toMatchObject({ Authorization: 'Bearer pub_test_key' })
    expect(lastCall().body).toEqual({
      number: '4242424242424242',
      cvc: '123',
      exp_month: '08',
      exp_year: '30',
      card_holder: 'Ada Lovelace',
    })
  })
})
