import { DataSource, EntityManager, IsNull } from 'typeorm';
import {
  CardSummary,
  CustomerRepository,
  DeliveryRepository,
  ProductRepository,
  Repositories,
  TransactionRepository,
  UnitOfWork,
} from '../../application/ports/repositories';
import { Customer } from '../../domain/customer';
import { Delivery } from '../../domain/delivery';
import { Page, ProductQuery, buildPage } from '../../domain/pagination';
import { OrderItem } from '../../domain/order';
import { Product } from '../../domain/product';
import { Transaction, TransactionStatus } from '../../domain/transaction';
import {
  CustomerEntity,
  DeliveryEntity,
  ProductEntity,
  TransactionEntity,
  TransactionItemEntity,
} from './orm-entities';

/** Escapes the LIKE wildcards so user input is always matched literally. */
export const escapeLike = (text: string): string =>
  text.replace(/[\\%_]/g, (wildcard) => `\\${wildcard}`);

export class TypeOrmProductRepository implements ProductRepository {
  constructor(private readonly manager: EntityManager) {}

  async findPage(query: ProductQuery): Promise<Page<Product>> {
    const builder = this.manager.createQueryBuilder(ProductEntity, 'product');

    if (query.search) {
      builder.andWhere(
        '(product.name ILIKE :search OR product.description ILIKE :search)',
        { search: `%${escapeLike(query.search)}%` },
      );
    }
    if (query.category) {
      builder.andWhere('product.category = :category', {
        category: query.category,
      });
    }
    if (query.minPriceInCents !== undefined) {
      builder.andWhere('product.priceInCents >= :min', {
        min: query.minPriceInCents,
      });
    }
    if (query.maxPriceInCents !== undefined) {
      builder.andWhere('product.priceInCents <= :max', {
        max: query.maxPriceInCents,
      });
    }
    if (query.inStock) {
      builder.andWhere('product.stock > 0');
    }

    const [items, totalItems] = await builder
      .orderBy(
        query.sortBy === 'price' ? 'product.priceInCents' : 'product.name',
        query.order === 'desc' ? 'DESC' : 'ASC',
      )
      .addOrderBy('product.id', 'ASC')
      .skip((query.page - 1) * query.limit)
      .take(query.limit)
      .getManyAndCount();

    return buildPage(items, totalItems, query.page, query.limit);
  }

  findById(id: string): Promise<Product | null> {
    return this.manager.findOneBy(ProductEntity, { id });
  }

  async listCategories(): Promise<string[]> {
    const rows = await this.manager
      .createQueryBuilder(ProductEntity, 'product')
      .select('DISTINCT product.category', 'category')
      .orderBy('category', 'ASC')
      .getRawMany<{ category: string }>();
    return rows.map((row) => row.category);
  }

  async decreaseStock(id: string, quantity: number): Promise<boolean> {
    const result = await this.manager
      .createQueryBuilder()
      .update(ProductEntity)
      .set({ stock: () => 'stock - :quantity' })
      .where('id = :id AND stock >= :quantity')
      .setParameters({ id, quantity })
      .execute();
    return result.affected === 1;
  }
}

export class TypeOrmCustomerRepository implements CustomerRepository {
  constructor(private readonly manager: EntityManager) {}

  findById(id: string): Promise<Customer | null> {
    return this.manager.findOneBy(CustomerEntity, { id });
  }

  findByEmail(email: string): Promise<Customer | null> {
    return this.manager.findOneBy(CustomerEntity, { email });
  }

  save(customer: Customer): Promise<Customer> {
    return this.manager.save(CustomerEntity, customer);
  }
}

const toOrderItem = (line: TransactionItemEntity): OrderItem => ({
  productId: line.productId,
  productName: line.productName,
  unitPriceInCents: line.unitPriceInCents,
  quantity: line.quantity,
});

export class TypeOrmTransactionRepository implements TransactionRepository {
  constructor(private readonly manager: EntityManager) {}

  async findById(id: string): Promise<Transaction | null> {
    return this.withItems(
      await this.manager.findOneBy(TransactionEntity, { id }),
    );
  }

  async findByIdForUpdate(id: string): Promise<Transaction | null> {
    return this.withItems(
      await this.manager.findOne(TransactionEntity, {
        where: { id },
        lock: { mode: 'pessimistic_write' },
      }),
    );
  }

  async save({ items, ...row }: Transaction): Promise<Transaction> {
    const saved = await this.manager.save(TransactionEntity, {
      ...row,
      updatedAt: new Date(),
    });
    // The lines of an order never change: they are written once and any
    // later save of the same transaction leaves them as they are.
    await this.manager
      .createQueryBuilder()
      .insert()
      .into(TransactionItemEntity)
      .values(items.map((item) => ({ ...item, transactionId: row.id })))
      .orIgnore()
      .execute();
    return { ...saved, items };
  }

  private async withItems(
    row: TransactionEntity | null,
  ): Promise<Transaction | null> {
    if (!row) {
      return null;
    }
    const lines = await this.manager.find(TransactionItemEntity, {
      where: { transactionId: row.id },
      order: { productName: 'ASC' },
    });
    return { ...row, items: lines.map(toOrderItem) };
  }

  async claimForPayment(id: string, card: CardSummary): Promise<boolean> {
    const now = new Date();
    const result = await this.manager.update(
      TransactionEntity,
      { id, status: TransactionStatus.PENDING, paymentStartedAt: IsNull() },
      {
        cardBrand: card.brand,
        cardLastFour: card.lastFour,
        paymentStartedAt: now,
        updatedAt: now,
      },
    );
    return result.affected === 1;
  }
}

export class TypeOrmDeliveryRepository implements DeliveryRepository {
  constructor(private readonly manager: EntityManager) {}

  findById(id: string): Promise<Delivery | null> {
    return this.manager.findOneBy(DeliveryEntity, { id });
  }

  findByTransactionId(transactionId: string): Promise<Delivery | null> {
    return this.manager.findOneBy(DeliveryEntity, { transactionId });
  }

  save(delivery: Delivery): Promise<Delivery> {
    return this.manager.save(DeliveryEntity, delivery);
  }
}

export const buildRepositories = (manager: EntityManager): Repositories => ({
  products: new TypeOrmProductRepository(manager),
  customers: new TypeOrmCustomerRepository(manager),
  transactions: new TypeOrmTransactionRepository(manager),
  deliveries: new TypeOrmDeliveryRepository(manager),
});

export class TypeOrmUnitOfWork implements UnitOfWork {
  constructor(private readonly dataSource: DataSource) {}

  run<T>(work: (repositories: Repositories) => Promise<T>): Promise<T> {
    return this.dataSource.transaction((manager) =>
      work(buildRepositories(manager)),
    );
  }
}
