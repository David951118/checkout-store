import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { App } from 'supertest/types';
import { CreateTransactionUseCase } from '../../application/use-cases/create-transaction.use-case';
import {
  GetCustomerUseCase,
  GetDeliveryUseCase,
  UpdateDeliveryAddressUseCase,
} from '../../application/use-cases/customers-deliveries.use-cases';
import { GetTransactionUseCase } from '../../application/use-cases/get-transaction.use-case';
import { ProcessPaymentUseCase } from '../../application/use-cases/process-payment.use-case';
import {
  GetProductUseCase,
  GetQuoteUseCase,
  ListProductsUseCase,
} from '../../application/use-cases/products.use-cases';
import { appError } from '../../domain/errors';
import { err, ok } from '../../shared/result';
import {
  aCustomer,
  aDelivery,
  aProduct,
  aTransaction,
  anItem,
} from '../../testing/in-memory';
import {
  CustomersController,
  DeliveriesController,
  HealthController,
} from './controllers/customers-deliveries.controller';
import {
  ProductsController,
  QuotesController,
} from './controllers/products.controller';
import { TransactionsController } from './controllers/transactions.controller';
import { setupApp } from './setup-app';

const ID = '3f0e8a0e-6c1d-4a57-9d0c-1b2f3a4b5c6d';
const details = { transaction: aTransaction(), delivery: aDelivery() };

const useCases = {
  listProducts: { execute: jest.fn() },
  getProduct: { execute: jest.fn() },
  getQuote: { execute: jest.fn() },
  createTransaction: { execute: jest.fn() },
  processPayment: { execute: jest.fn() },
  getTransaction: { execute: jest.fn() },
  getCustomer: { execute: jest.fn() },
  getDelivery: { execute: jest.fn() },
  updateAddress: { execute: jest.fn() },
};

const OTHER_ID = '7c9e6679-7425-40de-944b-e07fc1f90ae7';

const validOrder = {
  items: [{ productId: ID, quantity: 2 }],
  customer: {
    fullName: 'Ada Lovelace',
    email: 'ada@example.com',
    phone: '+573001112233',
  },
  delivery: {
    address: 'Calle 100 # 15-20',
    city: 'Bogotá',
    region: 'Cundinamarca',
  },
};

const validPayment = {
  cardToken: 'tok_test_12345_abcdef',
  cardBrand: 'VISA',
  cardLastFour: '4242',
  installments: 1,
  acceptanceToken: 'acceptance-token-value',
};

describe('HTTP API', () => {
  let app: INestApplication<App>;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      controllers: [
        ProductsController,
        QuotesController,
        TransactionsController,
        CustomersController,
        DeliveriesController,
        HealthController,
      ],
      providers: [
        { provide: ListProductsUseCase, useValue: useCases.listProducts },
        { provide: GetProductUseCase, useValue: useCases.getProduct },
        { provide: GetQuoteUseCase, useValue: useCases.getQuote },
        {
          provide: CreateTransactionUseCase,
          useValue: useCases.createTransaction,
        },
        { provide: ProcessPaymentUseCase, useValue: useCases.processPayment },
        { provide: GetTransactionUseCase, useValue: useCases.getTransaction },
        { provide: GetCustomerUseCase, useValue: useCases.getCustomer },
        { provide: GetDeliveryUseCase, useValue: useCases.getDelivery },
        {
          provide: UpdateDeliveryAddressUseCase,
          useValue: useCases.updateAddress,
        },
      ],
    }).compile();

    app = setupApp(moduleRef.createNestApplication(), [
      'http://localhost:5173',
    ]) as INestApplication<App>;
    await app.init();
  });

  afterAll(() => app.close());
  beforeEach(() => jest.clearAllMocks());

  const api = () => request(app.getHttpServer());

  describe('platform', () => {
    it('answers the health probe with security headers', async () => {
      const response = await api().get('/api/health').expect(200);

      expect(response.body).toEqual({ status: 'ok' });
      expect(response.headers['x-content-type-options']).toBe('nosniff');
      expect(response.headers['strict-transport-security']).toBeDefined();
      expect(response.headers['x-powered-by']).toBeUndefined();
    });

    it('only allows the configured origins (CORS)', async () => {
      const allowed = await api()
        .get('/api/health')
        .set('Origin', 'http://localhost:5173');
      const denied = await api()
        .get('/api/health')
        .set('Origin', 'https://evil.example');

      expect(allowed.headers['access-control-allow-origin']).toBe(
        'http://localhost:5173',
      );
      expect(denied.headers['access-control-allow-origin']).toBeUndefined();
    });

    it('publishes the OpenAPI document', async () => {
      const response = await api().get('/api/docs-json').expect(200);

      expect(Object.keys((response.body as { paths: object }).paths)).toEqual(
        expect.arrayContaining([
          '/api/products',
          '/api/quotes',
          '/api/transactions',
          '/api/transactions/{id}/payment',
          '/api/customers/{id}',
          '/api/deliveries/{id}',
        ]),
      );
    });
  });

  describe('GET /api/products', () => {
    const catalog = {
      items: [aProduct()],
      page: 1,
      limit: 12,
      totalItems: 1,
      totalPages: 1,
      categories: ['audio'],
    };

    it('applies the default pagination and sorting', async () => {
      useCases.listProducts.execute.mockResolvedValue(ok(catalog));

      const response = await api().get('/api/products').expect(200);

      expect(response.body).toEqual(catalog);
      expect(useCases.listProducts.execute).toHaveBeenCalledWith({
        page: 1,
        limit: 12,
        sortBy: 'name',
        order: 'asc',
      });
    });

    it('parses the filters from the query string', async () => {
      useCases.listProducts.execute.mockResolvedValue(ok(catalog));

      await api()
        .get('/api/products')
        .query({
          page: 2,
          limit: 5,
          search: ' head ',
          category: 'audio',
          minPriceInCents: 100,
          maxPriceInCents: 900,
          inStock: 'true',
          sortBy: 'price',
          order: 'desc',
        })
        .expect(200);

      expect(useCases.listProducts.execute).toHaveBeenCalledWith({
        page: 2,
        limit: 5,
        search: 'head',
        category: 'audio',
        minPriceInCents: 100,
        maxPriceInCents: 900,
        inStock: true,
        sortBy: 'price',
        order: 'desc',
      });
    });

    it.each([
      { page: 0 },
      { limit: 51 },
      { sortBy: 'stock' },
      { inStock: 'maybe' },
      { unknown: 'field' },
    ])('rejects the invalid query %p', async (query) => {
      await api().get('/api/products').query(query).expect(400);
      expect(useCases.listProducts.execute).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/products/:id', () => {
    it('returns the product', async () => {
      useCases.getProduct.execute.mockResolvedValue(ok(aProduct()));

      const response = await api().get(`/api/products/${ID}`).expect(200);

      expect(response.body).toEqual(aProduct());
    });

    it('answers 404 when it does not exist', async () => {
      useCases.getProduct.execute.mockResolvedValue(
        err(appError('NOT_FOUND', 'Product not found')),
      );

      const response = await api().get(`/api/products/${ID}`).expect(404);

      expect(response.body).toEqual({
        statusCode: 404,
        error: 'NOT_FOUND',
        message: 'Product not found',
      });
    });

    it('answers 400 for a malformed id', async () => {
      await api().get('/api/products/not-a-uuid').expect(400);
    });
  });

  describe('POST /api/quotes', () => {
    const cart = [
      { productId: ID, quantity: 3 },
      { productId: OTHER_ID, quantity: 1 },
    ];

    it('prices the products of a cart', async () => {
      const quote = {
        items: [anItem()],
        currency: 'COP',
        amountInCents: 20_000_000,
        vatInCents: 3_800_000,
        baseFeeInCents: 250_000,
        deliveryFeeInCents: 800_000,
        totalInCents: 24_850_000,
      };
      useCases.getQuote.execute.mockResolvedValue(ok(quote));

      const response = await api()
        .post('/api/quotes')
        .send({ items: cart })
        .expect(200);

      expect(response.body).toEqual(quote);
      expect((response.body as { vatInCents: number }).vatInCents).toBe(
        3_800_000,
      );
      expect(useCases.getQuote.execute).toHaveBeenCalledWith(cart);
    });

    it('answers 409 when the stock is not enough', async () => {
      useCases.getQuote.execute.mockResolvedValue(
        err(appError('INSUFFICIENT_STOCK', 'Only 1 left')),
      );

      await api().post('/api/quotes').send({ items: cart }).expect(409);
    });

    it.each([
      ['no items', {}],
      ['an empty cart', { items: [] }],
      ['items that are not a list', { items: 'all of them' }],
      [
        'a quantity above the limit',
        { items: [{ productId: ID, quantity: 11 }] },
      ],
      ['the same product twice', { items: [cart[0], cart[0]] }],
      [
        'more than ten different products',
        {
          items: Array.from({ length: 11 }, (_, index) => ({
            productId: `${ID.slice(0, -2)}${String(index).padStart(2, '0')}`,
            quantity: 1,
          })),
        },
      ],
      ['a client-side price', { items: [{ ...cart[0], unitPriceInCents: 1 }] }],
    ])('rejects %s', async (_name, body) => {
      await api().post('/api/quotes').send(body).expect(400);
      expect(useCases.getQuote.execute).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/transactions', () => {
    it('creates the pending transaction', async () => {
      useCases.createTransaction.execute.mockResolvedValue(ok(details));

      const response = await api()
        .post('/api/transactions')
        .send(validOrder)
        .expect(201);

      expect(response.body).toMatchObject({
        id: 'transaction-1',
        reference: 'ORD-1',
        status: 'PENDING',
        items: [anItem()],
        amountInCents: 20_000_000,
        vatInCents: 3_800_000,
        baseFeeInCents: 250_000,
        deliveryFeeInCents: 800_000,
        totalInCents: 24_850_000,
        delivery: { id: 'delivery-1', status: 'PENDING' },
      });
      expect(useCases.createTransaction.execute).toHaveBeenCalledWith({
        ...validOrder,
        delivery: { ...validOrder.delivery, postalCode: null },
      });
    });

    it('does not expose internal payment fields', async () => {
      useCases.createTransaction.execute.mockResolvedValue(ok(details));

      const response = await api().post('/api/transactions').send(validOrder);

      expect(response.body).not.toHaveProperty('gatewayTransactionId');
      expect(response.body).not.toHaveProperty('paymentStartedAt');
    });

    it.each([
      [
        'a malformed product id',
        { items: [{ productId: 'abc', quantity: 1 }] },
      ],
      ['a zero quantity', { items: [{ productId: ID, quantity: 0 }] }],
      ['a fractional quantity', { items: [{ productId: ID, quantity: 1.5 }] }],
      ['too many units', { items: [{ productId: ID, quantity: 11 }] }],
      ['no products', { items: [] }],
      [
        'the same product twice',
        { items: [validOrder.items[0], validOrder.items[0]] },
      ],
      ['the old single product shape', { productId: ID, quantity: 1 }],
      [
        'an invalid email',
        { customer: { ...validOrder.customer, email: 'nope' } },
      ],
      [
        'an invalid phone',
        { customer: { ...validOrder.customer, phone: 'abc' } },
      ],
      [
        'a short address',
        { delivery: { ...validOrder.delivery, address: 'x' } },
      ],
      ['a missing customer', { customer: undefined }],
      ['a client-side price', { totalInCents: 1 }],
    ])('rejects %s', async (_name, change) => {
      await api()
        .post('/api/transactions')
        .send({ ...validOrder, ...change })
        .expect(400);
      expect(useCases.createTransaction.execute).not.toHaveBeenCalled();
    });
  });

  describe('POST /api/transactions/:id/payment', () => {
    it('charges the card and returns the settled transaction', async () => {
      useCases.processPayment.execute.mockResolvedValue(
        ok({
          transaction: aTransaction({ status: 'APPROVED' }),
          delivery: aDelivery({ status: 'ASSIGNED' }),
        }),
      );

      const response = await api()
        .post(`/api/transactions/${ID}/payment`)
        .send(validPayment)
        .expect(200);

      expect(response.body).toMatchObject({
        status: 'APPROVED',
        delivery: { status: 'ASSIGNED' },
      });
      expect(useCases.processPayment.execute).toHaveBeenCalledWith({
        transactionId: ID,
        cardToken: 'tok_test_12345_abcdef',
        card: { brand: 'VISA', lastFour: '4242' },
        installments: 1,
        acceptanceToken: 'acceptance-token-value',
        personalDataAuthToken: undefined,
      });
    });

    it('answers 409 when the transaction was already paid', async () => {
      useCases.processPayment.execute.mockResolvedValue(
        err(appError('CONFLICT', 'Already sent to payment')),
      );

      await api()
        .post(`/api/transactions/${ID}/payment`)
        .send(validPayment)
        .expect(409);
    });

    it.each([
      ['raw card data', { number: '4242424242424242', cvc: '123' }],
      ['a malformed token', { cardToken: 'x' }],
      ['an invalid last four', { cardLastFour: '42' }],
      ['zero installments', { installments: 0 }],
      ['a missing acceptance token', { acceptanceToken: undefined }],
    ])('rejects %s', async (_name, change) => {
      await api()
        .post(`/api/transactions/${ID}/payment`)
        .send({ ...validPayment, ...change })
        .expect(400);
      expect(useCases.processPayment.execute).not.toHaveBeenCalled();
    });
  });

  describe('GET /api/transactions/:id', () => {
    it('returns the transaction', async () => {
      useCases.getTransaction.execute.mockResolvedValue(ok(details));

      const response = await api().get(`/api/transactions/${ID}`).expect(200);

      expect(response.body).toMatchObject({ id: 'transaction-1' });
    });

    it('answers 502 if a gateway failure ever surfaces', async () => {
      useCases.getTransaction.execute.mockResolvedValue(
        err(appError('GATEWAY', 'down')),
      );

      await api().get(`/api/transactions/${ID}`).expect(502);
    });
  });

  describe('customers and deliveries', () => {
    it('returns a customer', async () => {
      useCases.getCustomer.execute.mockResolvedValue(ok(aCustomer()));

      const response = await api().get(`/api/customers/${ID}`).expect(200);

      expect(response.body).toEqual(aCustomer());
    });

    it('returns a delivery', async () => {
      useCases.getDelivery.execute.mockResolvedValue(ok(aDelivery()));

      const response = await api().get(`/api/deliveries/${ID}`).expect(200);

      expect(response.body).toEqual(aDelivery());
    });

    it('updates only the address fields that were sent', async () => {
      useCases.updateAddress.execute.mockResolvedValue(
        ok(aDelivery({ city: 'Medellín' })),
      );

      await api()
        .patch(`/api/deliveries/${ID}`)
        .send({ city: ' Medellín ' })
        .expect(200);

      expect(useCases.updateAddress.execute).toHaveBeenCalledWith(ID, {
        city: 'Medellín',
      });
    });

    it('does not let the client change the delivery status', async () => {
      await api()
        .patch(`/api/deliveries/${ID}`)
        .send({ status: 'ASSIGNED' })
        .expect(400);
    });

    it('answers 409 when the delivery is closed', async () => {
      useCases.updateAddress.execute.mockResolvedValue(
        err(appError('CONFLICT', 'closed')),
      );

      await api()
        .patch(`/api/deliveries/${ID}`)
        .send({ city: 'Cali' })
        .expect(409);
    });
  });
});
