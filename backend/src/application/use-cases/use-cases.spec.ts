import { err, ok } from '../../shared/result';
import {
  FakeGateway,
  InMemoryStore,
  aCustomer,
  aDelivery,
  aProduct,
  anItem,
  fees,
  payment,
  storeWithOrder,
} from '../../testing/in-memory';
import { appError } from '../../domain/errors';
import { ProductQuery } from '../../domain/pagination';
import { CreateTransactionUseCase } from './create-transaction.use-case';
import {
  GetCustomerUseCase,
  GetDeliveryUseCase,
  UpdateDeliveryAddressUseCase,
} from './customers-deliveries.use-cases';
import { GetTransactionUseCase } from './get-transaction.use-case';
import {
  ProcessPaymentCommand,
  ProcessPaymentUseCase,
} from './process-payment.use-case';
import {
  GetProductUseCase,
  GetQuoteUseCase,
  ListProductsUseCase,
} from './products.use-cases';

const query: ProductQuery = {
  page: 1,
  limit: 10,
  sortBy: 'name',
  order: 'asc',
};

const mouse = aProduct({
  id: 'product-2',
  name: 'Gaming Mouse',
  priceInCents: 500_000,
  stock: 4,
});
const mouseItem = anItem({
  productId: 'product-2',
  productName: 'Gaming Mouse',
  unitPriceInCents: 500_000,
  quantity: 3,
});

describe('product use cases', () => {
  const store = new InMemoryStore();
  store.productRows.set('product-1', aProduct());

  it('lists a page of products together with the categories', async () => {
    const result = await new ListProductsUseCase(store.products).execute(query);

    expect(result).toMatchObject({
      ok: true,
      value: { totalItems: 1, categories: ['audio'], items: [aProduct()] },
    });
  });

  it('rejects an inverted price range', async () => {
    const result = await new ListProductsUseCase(store.products).execute({
      ...query,
      minPriceInCents: 200,
      maxPriceInCents: 100,
    });

    expect(result).toMatchObject({ ok: false, error: { kind: 'VALIDATION' } });
  });

  it('gets a product by id', async () => {
    const useCase = new GetProductUseCase(store.products);

    expect(await useCase.execute('product-1')).toEqual(ok(aProduct()));
    expect(await useCase.execute('missing')).toMatchObject({
      ok: false,
      error: { kind: 'NOT_FOUND' },
    });
  });

  it('quotes an order with its fees', async () => {
    const result = await new GetQuoteUseCase(store.products, fees).execute([
      { productId: 'product-1', quantity: 2 },
    ]);

    expect(result).toEqual(
      ok({
        items: [anItem()],
        currency: 'COP',
        amountInCents: 20_000_000,
        vatInCents: 3_800_000,
        baseFeeInCents: 250_000,
        deliveryFeeInCents: 800_000,
        totalInCents: 24_850_000,
      }),
    );
  });

  it('does not quote more units than the stock', async () => {
    const result = await new GetQuoteUseCase(store.products, fees).execute([
      { productId: 'product-1', quantity: 6 },
    ]);

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'INSUFFICIENT_STOCK' },
    });
  });

  it('quotes a cart with several products and a single set of fees', async () => {
    const cart = new InMemoryStore();
    cart.productRows.set('product-1', aProduct());
    cart.productRows.set('product-2', mouse);

    const result = await new GetQuoteUseCase(cart.products, fees).execute([
      { productId: 'product-1', quantity: 2 },
      { productId: 'product-2', quantity: 3 },
    ]);

    expect(result).toMatchObject({
      ok: true,
      value: {
        items: [anItem(), mouseItem],
        amountInCents: 21_500_000,
        vatInCents: 4_085_000,
        totalInCents: 26_635_000,
      },
    });
  });

  it.each([
    ['an empty cart', [], 'VALIDATION'],
    [
      'a repeated product',
      [
        { productId: 'product-1', quantity: 1 },
        { productId: 'product-1', quantity: 1 },
      ],
      'VALIDATION',
    ],
    [
      'an unknown product',
      [{ productId: 'missing', quantity: 1 }],
      'NOT_FOUND',
    ],
  ])('does not quote %s', async (_name, items, kind) => {
    const result = await new GetQuoteUseCase(store.products, fees).execute(
      items,
    );

    expect(result).toMatchObject({ ok: false, error: { kind } });
  });

  it('does not mix currencies in one order', async () => {
    const cart = new InMemoryStore();
    cart.productRows.set('product-1', aProduct());
    cart.productRows.set('product-2', { ...mouse, currency: 'USD' });

    const result = await new GetQuoteUseCase(cart.products, fees).execute([
      { productId: 'product-1', quantity: 1 },
      { productId: 'product-2', quantity: 1 },
    ]);

    expect(result).toMatchObject({ ok: false, error: { kind: 'VALIDATION' } });
  });
});

describe('CreateTransactionUseCase', () => {
  const command = {
    items: [{ productId: 'product-1', quantity: 2 }],
    customer: {
      fullName: ' Ada Lovelace ',
      email: 'Ada@Example.com',
      phone: '+573001112233',
    },
    delivery: {
      address: 'Calle 1 # 2-3',
      city: 'Bogotá',
      region: 'Cundinamarca',
      postalCode: null,
    },
  };

  const setup = () => {
    const store = new InMemoryStore();
    store.productRows.set('product-1', aProduct());
    return {
      store,
      useCase: new CreateTransactionUseCase(store.products, store, fees),
    };
  };

  it('registers a PENDING transaction with its customer and delivery', async () => {
    const { store, useCase } = setup();

    const result = await useCase.execute(command);

    if (!result.ok) throw new Error(result.error.message);
    const { transaction, delivery } = result.value;
    expect(transaction).toMatchObject({
      status: 'PENDING',
      items: [anItem()],
      amountInCents: 20_000_000,
      vatInCents: 3_800_000,
      baseFeeInCents: 250_000,
      deliveryFeeInCents: 800_000,
      totalInCents: 24_850_000,
      gatewayTransactionId: null,
    });
    expect(store.transactionRows.get(transaction.id)).toMatchObject({
      vatInCents: 3_800_000,
      totalInCents: 24_850_000,
    });
    expect(transaction.reference).toMatch(/^ORD-\d+-[0-9A-F]{8}$/);
    expect(delivery).toMatchObject({
      transactionId: transaction.id,
      status: 'PENDING',
      city: 'Bogotá',
    });
    expect(store.customerRows.get(transaction.customerId)).toMatchObject({
      fullName: 'Ada Lovelace',
      email: 'ada@example.com',
    });
  });

  it('does not touch the stock before the payment', async () => {
    const { store, useCase } = setup();

    await useCase.execute(command);

    expect(store.productRows.get('product-1')?.stock).toBe(5);
  });

  it('reuses the customer that already has that email', async () => {
    const { store, useCase } = setup();
    store.customerRows.set('customer-1', aCustomer({ fullName: 'Old name' }));

    const result = await useCase.execute(command);

    expect(result).toMatchObject({
      ok: true,
      value: { transaction: { customerId: 'customer-1' } },
    });
    expect(store.customerRows.size).toBe(1);
    expect(store.customerRows.get('customer-1')?.fullName).toBe('Ada Lovelace');
  });

  it('fails when the product does not exist', async () => {
    const { store, useCase } = setup();

    const result = await useCase.execute({
      ...command,
      items: [{ productId: 'missing', quantity: 1 }],
    });

    expect(result).toMatchObject({ ok: false, error: { kind: 'NOT_FOUND' } });
    expect(store.transactionRows.size).toBe(0);
  });

  it('fails when there is not enough stock', async () => {
    const { store, useCase } = setup();

    const result = await useCase.execute({
      ...command,
      items: [{ productId: 'product-1', quantity: 6 }],
    });

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'INSUFFICIENT_STOCK' },
    });
    expect(store.transactionRows.size).toBe(0);
  });

  it('registers a cart with several products as one transaction', async () => {
    const { store, useCase } = setup();
    store.productRows.set('product-2', mouse);

    const result = await useCase.execute({
      ...command,
      items: [...command.items, { productId: 'product-2', quantity: 3 }],
    });

    expect(result).toMatchObject({
      ok: true,
      value: {
        transaction: {
          items: [anItem(), mouseItem],
          amountInCents: 21_500_000,
          vatInCents: 4_085_000,
          totalInCents: 26_635_000,
        },
      },
    });
    expect(store.transactionRows.size).toBe(1);
    expect(store.deliveryRows.size).toBe(1);
  });

  it('registers nothing when one product of the cart has no stock', async () => {
    const { store, useCase } = setup();
    store.productRows.set('product-2', { ...mouse, stock: 0 });

    const result = await useCase.execute({
      ...command,
      items: [...command.items, { productId: 'product-2', quantity: 1 }],
    });

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'INSUFFICIENT_STOCK' },
    });
    expect(store.transactionRows.size).toBe(0);
  });
});

describe('ProcessPaymentUseCase', () => {
  const command: ProcessPaymentCommand = {
    transactionId: 'transaction-1',
    cardToken: 'tok_test_1',
    card: { brand: 'VISA', lastFour: '4242' },
    installments: 1,
    acceptanceToken: 'acceptance',
    personalDataAuthToken: 'personal',
  };

  const setup = (store = storeWithOrder()) => {
    const gateway = new FakeGateway();
    const useCase = new ProcessPaymentUseCase(
      store.transactions,
      store.customers,
      store.products,
      store,
      gateway,
      { attempts: 3, delayMs: 0 },
    );
    return { store, gateway, useCase };
  };

  it('approves the order: updates transaction, delivery and stock', async () => {
    const { store, gateway, useCase } = setup();

    const result = await useCase.execute(command);

    expect(result).toMatchObject({
      ok: true,
      value: {
        transaction: {
          status: 'APPROVED',
          gatewayTransactionId: 'gw-1',
          cardBrand: 'VISA',
          cardLastFour: '4242',
        },
        delivery: { status: 'ASSIGNED' },
      },
    });
    expect(store.productRows.get('product-1')?.stock).toBe(3);
    expect(gateway.charge).toHaveBeenCalledWith({
      reference: 'ORD-1',
      // The card is charged the total, VAT included.
      amountInCents: 24_850_000,
      currency: 'COP',
      customerEmail: 'ada@example.com',
      cardToken: 'tok_test_1',
      installments: 1,
      acceptanceToken: 'acceptance',
      personalDataAuthToken: 'personal',
    });
  });

  it('cancels the delivery and keeps the stock when the card is declined', async () => {
    const { store, gateway, useCase } = setup();
    gateway.chargeResult = ok(payment('DECLINED', 'Insufficient funds'));

    const result = await useCase.execute(command);

    expect(result).toMatchObject({
      ok: true,
      value: {
        transaction: {
          status: 'DECLINED',
          statusMessage: 'Insufficient funds',
        },
        delivery: { status: 'CANCELLED' },
      },
    });
    expect(store.productRows.get('product-1')?.stock).toBe(5);
  });

  it('settles the order as ERROR when the gateway cannot be reached', async () => {
    const { store, gateway, useCase } = setup();
    gateway.chargeResult = err(appError('GATEWAY', 'Gateway unavailable'));

    const result = await useCase.execute(command);

    expect(result).toMatchObject({
      ok: true,
      value: {
        transaction: { status: 'ERROR', statusMessage: 'Gateway unavailable' },
        delivery: { status: 'CANCELLED' },
      },
    });
    expect(store.productRows.get('product-1')?.stock).toBe(5);
    expect(gateway.getPayment).not.toHaveBeenCalled();
  });

  it('polls the gateway until the payment reaches a final status', async () => {
    const { gateway, useCase } = setup();
    gateway.chargeResult = ok(payment('PENDING'));
    gateway.paymentResults = [
      err(appError('GATEWAY', 'timeout')),
      ok(payment('APPROVED')),
    ];

    const result = await useCase.execute(command);

    expect(result).toMatchObject({
      ok: true,
      value: { transaction: { status: 'APPROVED' } },
    });
    expect(gateway.getPayment).toHaveBeenCalledTimes(2);
  });

  it('leaves the order PENDING when the gateway does not decide in time', async () => {
    const { store, gateway, useCase } = setup();
    gateway.chargeResult = ok(payment('PENDING'));

    const result = await useCase.execute(command);

    expect(result).toMatchObject({
      ok: true,
      value: {
        transaction: { status: 'PENDING', gatewayTransactionId: 'gw-1' },
        delivery: { status: 'PENDING' },
      },
    });
    expect(gateway.getPayment).toHaveBeenCalledTimes(3);
    expect(store.productRows.get('product-1')?.stock).toBe(5);
  });

  it('backorders the delivery if the stock ran out while paying', async () => {
    const { store, gateway, useCase } = setup();
    gateway.charge.mockImplementation(() => {
      store.productRows.set('product-1', aProduct({ stock: 0 }));
      return Promise.resolve(ok(payment('APPROVED')));
    });

    const result = await useCase.execute(command);

    expect(result).toMatchObject({
      ok: true,
      value: {
        transaction: { status: 'APPROVED' },
        delivery: { status: 'BACKORDERED' },
      },
    });
  });

  describe('with several products in the order', () => {
    const cartOrder = () => {
      const store = storeWithOrder({ items: [anItem(), mouseItem] });
      store.productRows.set('product-2', mouse);
      return store;
    };

    it('takes the units of every product from stock', async () => {
      const { store, useCase } = setup(cartOrder());

      const result = await useCase.execute(command);

      expect(result).toMatchObject({
        ok: true,
        value: { delivery: { status: 'ASSIGNED' } },
      });
      expect(store.productRows.get('product-1')?.stock).toBe(3);
      expect(store.productRows.get('product-2')?.stock).toBe(1);
    });

    it('does not charge when one of the products ran out', async () => {
      const store = cartOrder();
      store.productRows.set('product-2', { ...mouse, stock: 2 });
      const { gateway, useCase } = setup(store);

      const result = await useCase.execute(command);

      expect(result).toMatchObject({
        ok: false,
        error: { kind: 'INSUFFICIENT_STOCK' },
      });
      expect(gateway.charge).not.toHaveBeenCalled();
      expect(store.productRows.get('product-1')?.stock).toBe(5);
    });

    it('backorders the delivery when a product runs out while paying', async () => {
      const { store, gateway, useCase } = setup(cartOrder());
      gateway.charge.mockImplementation(() => {
        store.productRows.set('product-2', { ...mouse, stock: 0 });
        return Promise.resolve(ok(payment('APPROVED')));
      });

      const result = await useCase.execute(command);

      expect(result).toMatchObject({
        ok: true,
        value: {
          transaction: { status: 'APPROVED' },
          delivery: { status: 'BACKORDERED' },
        },
      });
      // The units that were available are still reserved for the order.
      expect(store.productRows.get('product-1')?.stock).toBe(3);
      expect(store.productRows.get('product-2')?.stock).toBe(0);
    });

    it('keeps every stock untouched when the card is declined', async () => {
      const { store, gateway, useCase } = setup(cartOrder());
      gateway.chargeResult = ok(payment('DECLINED'));

      await useCase.execute(command);

      expect(store.productRows.get('product-1')?.stock).toBe(5);
      expect(store.productRows.get('product-2')?.stock).toBe(4);
    });
  });

  it('refuses to settle an order that lost its delivery', async () => {
    const { store, useCase } = setup();
    store.deliveryRows.clear();

    await expect(useCase.execute(command)).rejects.toThrow(
      'Transaction transaction-1 has no order data',
    );
  });

  it('never charges the same transaction twice', async () => {
    const { gateway, useCase } = setup();

    await useCase.execute(command);
    const second = await useCase.execute(command);

    expect(second).toMatchObject({ ok: false, error: { kind: 'CONFLICT' } });
    expect(gateway.charge).toHaveBeenCalledTimes(1);
  });

  it('rejects a concurrent payment that lost the claim', async () => {
    const { store, gateway, useCase } = setup();
    store.transactions.claimForPayment = () => Promise.resolve(false);

    const result = await useCase.execute(command);

    expect(result).toMatchObject({ ok: false, error: { kind: 'CONFLICT' } });
    expect(gateway.charge).not.toHaveBeenCalled();
  });

  it('does not charge when the stock is gone', async () => {
    const { gateway, useCase } = setup(storeWithOrder({}, { stock: 1 }));

    const result = await useCase.execute(command);

    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'INSUFFICIENT_STOCK' },
    });
    expect(gateway.charge).not.toHaveBeenCalled();
  });

  it.each([
    ['transaction', (store: InMemoryStore) => store.transactionRows.clear()],
    ['customer', (store: InMemoryStore) => store.customerRows.clear()],
    ['product', (store: InMemoryStore) => store.productRows.clear()],
  ])('fails with NOT_FOUND when the %s is missing', async (_name, remove) => {
    const { store, gateway, useCase } = setup();
    remove(store);

    const result = await useCase.execute(command);

    expect(result).toMatchObject({ ok: false, error: { kind: 'NOT_FOUND' } });
    expect(gateway.charge).not.toHaveBeenCalled();
  });
});

describe('GetTransactionUseCase', () => {
  const setup = (store = storeWithOrder()) => {
    const gateway = new FakeGateway();
    const useCase = new GetTransactionUseCase(
      store.transactions,
      store.deliveries,
      store,
      gateway,
    );
    return { store, gateway, useCase };
  };

  it('returns the transaction with its delivery', async () => {
    const { gateway, useCase } = setup();

    const result = await useCase.execute('transaction-1');

    expect(result).toMatchObject({
      ok: true,
      value: {
        transaction: { id: 'transaction-1', status: 'PENDING' },
        delivery: { id: 'delivery-1' },
      },
    });
    expect(gateway.getPayment).not.toHaveBeenCalled();
  });

  it('fails with NOT_FOUND for an unknown id', async () => {
    const { useCase } = setup();

    expect(await useCase.execute('missing')).toMatchObject({
      ok: false,
      error: { kind: 'NOT_FOUND' },
    });
  });

  it('settles a pending payment that the gateway already decided', async () => {
    const { store, gateway, useCase } = setup(
      storeWithOrder({ gatewayTransactionId: 'gw-1' }),
    );
    gateway.paymentResults = [ok(payment('APPROVED'))];

    const result = await useCase.execute('transaction-1');

    expect(result).toMatchObject({
      ok: true,
      value: {
        transaction: { status: 'APPROVED' },
        delivery: { status: 'ASSIGNED' },
      },
    });
    expect(store.productRows.get('product-1')?.stock).toBe(3);
  });

  it.each([
    ['is still pending', ok(payment('PENDING'))],
    ['cannot be reached', err(appError('GATEWAY', 'down'))],
  ])('keeps the order PENDING when the gateway %s', async (_name, answer) => {
    const { gateway, useCase } = setup(
      storeWithOrder({ gatewayTransactionId: 'gw-1' }),
    );
    gateway.paymentResults = [answer];

    const result = await useCase.execute('transaction-1');

    expect(result).toMatchObject({
      ok: true,
      value: { transaction: { status: 'PENDING' } },
    });
  });

  it('does not ask the gateway again for a settled transaction', async () => {
    const { gateway, useCase } = setup(
      storeWithOrder({ status: 'APPROVED', gatewayTransactionId: 'gw-1' }),
    );

    await useCase.execute('transaction-1');

    expect(gateway.getPayment).not.toHaveBeenCalled();
  });
});

describe('customer and delivery use cases', () => {
  it('gets a customer by id', async () => {
    const store = storeWithOrder();
    const useCase = new GetCustomerUseCase(store.customers);

    expect(await useCase.execute('customer-1')).toEqual(ok(aCustomer()));
    expect(await useCase.execute('missing')).toMatchObject({
      ok: false,
      error: { kind: 'NOT_FOUND' },
    });
  });

  it('gets a delivery by id', async () => {
    const store = storeWithOrder();
    const useCase = new GetDeliveryUseCase(store.deliveries);

    expect(await useCase.execute('delivery-1')).toEqual(ok(aDelivery()));
    expect(await useCase.execute('missing')).toMatchObject({
      ok: false,
      error: { kind: 'NOT_FOUND' },
    });
  });

  it('changes the address of an open delivery', async () => {
    const store = storeWithOrder();
    const useCase = new UpdateDeliveryAddressUseCase(store.deliveries);

    const result = await useCase.execute('delivery-1', { city: 'Medellín' });

    expect(result).toEqual(ok(aDelivery({ city: 'Medellín' })));
    expect(store.deliveryRows.get('delivery-1')?.city).toBe('Medellín');
  });

  it('does not change a cancelled delivery', async () => {
    const store = storeWithOrder();
    store.deliveryRows.set('delivery-1', aDelivery({ status: 'CANCELLED' }));
    const useCase = new UpdateDeliveryAddressUseCase(store.deliveries);

    const result = await useCase.execute('delivery-1', { city: 'Medellín' });

    expect(result).toMatchObject({ ok: false, error: { kind: 'CONFLICT' } });
  });

  it('fails with NOT_FOUND for an unknown delivery', async () => {
    const useCase = new UpdateDeliveryAddressUseCase(
      new InMemoryStore().deliveries,
    );

    expect(await useCase.execute('missing', {})).toMatchObject({
      ok: false,
      error: { kind: 'NOT_FOUND' },
    });
  });
});
