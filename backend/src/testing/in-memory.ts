import {
  GatewayPayment,
  PaymentGateway,
} from '../application/ports/payment-gateway';
import {
  CardSummary,
  Repositories,
  UnitOfWork,
} from '../application/ports/repositories';
import { Customer } from '../domain/customer';
import { Delivery } from '../domain/delivery';
import { AppError } from '../domain/errors';
import { OrderItem } from '../domain/order';
import { Page, ProductQuery, buildPage } from '../domain/pagination';
import { CheckoutFees } from '../domain/pricing';
import { Product } from '../domain/product';
import { Transaction, TransactionStatus } from '../domain/transaction';
import { Result, ok } from '../shared/result';

/** In-memory adapters used by the unit tests of the application layer. */
export class InMemoryStore implements Repositories, UnitOfWork {
  productRows = new Map<string, Product>();
  customerRows = new Map<string, Customer>();
  transactionRows = new Map<string, Transaction>();
  deliveryRows = new Map<string, Delivery>();

  products = {
    findPage: (query: ProductQuery): Promise<Page<Product>> => {
      const all = [...this.productRows.values()];
      return Promise.resolve(
        buildPage(all, all.length, query.page, query.limit),
      );
    },
    findById: (id: string) => Promise.resolve(this.productRows.get(id) ?? null),
    listCategories: () =>
      Promise.resolve([
        ...new Set([...this.productRows.values()].map((p) => p.category)),
      ]),
    decreaseStock: (id: string, quantity: number) => {
      const product = this.productRows.get(id);
      if (!product || product.stock < quantity) {
        return Promise.resolve(false);
      }
      this.productRows.set(id, { ...product, stock: product.stock - quantity });
      return Promise.resolve(true);
    },
  };

  customers = {
    findById: (id: string) =>
      Promise.resolve(this.customerRows.get(id) ?? null),
    findByEmail: (email: string) =>
      Promise.resolve(
        [...this.customerRows.values()].find((c) => c.email === email) ?? null,
      ),
    save: (customer: Customer) => {
      this.customerRows.set(customer.id, customer);
      return Promise.resolve(customer);
    },
  };

  transactions = {
    findById: (id: string) =>
      Promise.resolve(this.transactionRows.get(id) ?? null),
    findByIdForUpdate: (id: string) =>
      Promise.resolve(this.transactionRows.get(id) ?? null),
    save: (transaction: Transaction) => {
      this.transactionRows.set(transaction.id, transaction);
      return Promise.resolve(transaction);
    },
    claimForPayment: (id: string, card: CardSummary) => {
      const transaction = this.transactionRows.get(id);
      if (
        !transaction ||
        transaction.status !== TransactionStatus.PENDING ||
        transaction.paymentStartedAt
      ) {
        return Promise.resolve(false);
      }
      this.transactionRows.set(id, {
        ...transaction,
        cardBrand: card.brand,
        cardLastFour: card.lastFour,
        paymentStartedAt: new Date(),
      });
      return Promise.resolve(true);
    },
  };

  deliveries = {
    findById: (id: string) =>
      Promise.resolve(this.deliveryRows.get(id) ?? null),
    findByTransactionId: (transactionId: string) =>
      Promise.resolve(
        [...this.deliveryRows.values()].find(
          (d) => d.transactionId === transactionId,
        ) ?? null,
      ),
    save: (delivery: Delivery) => {
      this.deliveryRows.set(delivery.id, delivery);
      return Promise.resolve(delivery);
    },
  };

  run<T>(work: (repositories: Repositories) => Promise<T>): Promise<T> {
    return work(this);
  }
}

export class FakeGateway implements PaymentGateway {
  chargeResult: Result<GatewayPayment, AppError> = ok(
    payment(TransactionStatus.APPROVED),
  );
  paymentResults: Result<GatewayPayment, AppError>[] = [];
  charge = jest.fn(() => Promise.resolve(this.chargeResult));
  getPayment = jest.fn(() =>
    Promise.resolve(
      this.paymentResults.shift() ?? ok(payment(TransactionStatus.PENDING)),
    ),
  );
}

export function payment(
  status: TransactionStatus,
  statusMessage: string | null = null,
): GatewayPayment {
  return { id: 'gw-1', status, statusMessage };
}

export const fees: CheckoutFees = {
  baseFeeInCents: 250_000,
  deliveryFeeInCents: 800_000,
};

export const aProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'product-1',
  name: 'Wireless Headphones',
  description: 'Noise cancelling headphones',
  category: 'audio',
  priceInCents: 10_000_000,
  currency: 'COP',
  stock: 5,
  imageUrl: '/images/headphones.svg',
  ...overrides,
});

export const aCustomer = (overrides: Partial<Customer> = {}): Customer => ({
  id: 'customer-1',
  fullName: 'Ada Lovelace',
  email: 'ada@example.com',
  phone: '+573001112233',
  ...overrides,
});

export function anItem(overrides: Partial<OrderItem> = {}): OrderItem {
  return {
    productId: 'product-1',
    productName: 'Wireless Headphones',
    unitPriceInCents: 10_000_000,
    quantity: 2,
    ...overrides,
  };
}

export const aTransaction = (
  overrides: Partial<Transaction> = {},
): Transaction => ({
  id: 'transaction-1',
  reference: 'ORD-1',
  customerId: 'customer-1',
  items: [anItem()],
  currency: 'COP',
  amountInCents: 20_000_000,
  vatInCents: 3_800_000,
  baseFeeInCents: 250_000,
  deliveryFeeInCents: 800_000,
  totalInCents: 24_850_000,
  status: TransactionStatus.PENDING,
  statusMessage: null,
  gatewayTransactionId: null,
  cardBrand: null,
  cardLastFour: null,
  paymentStartedAt: null,
  createdAt: new Date('2026-01-01T00:00:00Z'),
  updatedAt: new Date('2026-01-01T00:00:00Z'),
  ...overrides,
});

export const aDelivery = (overrides: Partial<Delivery> = {}): Delivery => ({
  id: 'delivery-1',
  transactionId: 'transaction-1',
  customerId: 'customer-1',
  status: 'PENDING',
  address: 'Calle 1 # 2-3',
  city: 'Bogotá',
  region: 'Cundinamarca',
  postalCode: '110111',
  ...overrides,
});

/** A store that already holds a complete PENDING order. */
export const storeWithOrder = (
  transaction: Partial<Transaction> = {},
  product: Partial<Product> = {},
): InMemoryStore => {
  const store = new InMemoryStore();
  store.productRows.set('product-1', aProduct(product));
  store.customerRows.set('customer-1', aCustomer());
  store.transactionRows.set('transaction-1', aTransaction(transaction));
  store.deliveryRows.set('delivery-1', aDelivery());
  return store;
};
