import { Customer } from '../../domain/customer';
import { Delivery } from '../../domain/delivery';
import { Page, ProductQuery } from '../../domain/pagination';
import { Product } from '../../domain/product';
import { Transaction } from '../../domain/transaction';

export interface ProductRepository {
  findPage(query: ProductQuery): Promise<Page<Product>>;
  findById(id: string): Promise<Product | null>;
  listCategories(): Promise<string[]>;
  /** Atomically takes units from stock. Returns false when there are not enough. */
  decreaseStock(id: string, quantity: number): Promise<boolean>;
}

export interface CustomerRepository {
  findById(id: string): Promise<Customer | null>;
  findByEmail(email: string): Promise<Customer | null>;
  save(customer: Customer): Promise<Customer>;
}

export interface CardSummary {
  brand: string;
  lastFour: string;
}

export interface TransactionRepository {
  /** Transactions are always read and saved together with their items. */
  findById(id: string): Promise<Transaction | null>;
  /** Locks the row until the surrounding unit of work finishes. */
  findByIdForUpdate(id: string): Promise<Transaction | null>;
  save(transaction: Transaction): Promise<Transaction>;
  /**
   * Marks a PENDING transaction as "payment started" exactly once, so two
   * concurrent requests can never charge the same order twice.
   */
  claimForPayment(id: string, card: CardSummary): Promise<boolean>;
}

export interface DeliveryRepository {
  findById(id: string): Promise<Delivery | null>;
  findByTransactionId(transactionId: string): Promise<Delivery | null>;
  save(delivery: Delivery): Promise<Delivery>;
}

export interface Repositories {
  products: ProductRepository;
  customers: CustomerRepository;
  transactions: TransactionRepository;
  deliveries: DeliveryRepository;
}

/** Runs the work inside a single database transaction (all or nothing). */
export interface UnitOfWork {
  run<T>(work: (repositories: Repositories) => Promise<T>): Promise<T>;
}
