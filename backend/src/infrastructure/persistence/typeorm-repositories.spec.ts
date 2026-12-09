import { DataSource, EntityManager, getMetadataArgsStorage } from 'typeorm';
import {
  aCustomer,
  aDelivery,
  aProduct,
  aTransaction,
  anItem,
} from '../../testing/in-memory';
import {
  CustomerEntity,
  DeliveryEntity,
  ProductEntity,
  TransactionEntity,
  TransactionItemEntity,
  bigintToNumber,
} from './orm-entities';
import {
  TypeOrmCustomerRepository,
  TypeOrmDeliveryRepository,
  TypeOrmProductRepository,
  TypeOrmTransactionRepository,
  TypeOrmUnitOfWork,
  escapeLike,
} from './typeorm-repositories';

const createBuilder = () => {
  const builder = {
    insert: jest.fn(),
    into: jest.fn(),
    values: jest.fn(),
    orIgnore: jest.fn(),
    andWhere: jest.fn(),
    orderBy: jest.fn(),
    addOrderBy: jest.fn(),
    skip: jest.fn(),
    take: jest.fn(),
    select: jest.fn(),
    update: jest.fn(),
    set: jest.fn(),
    where: jest.fn(),
    setParameters: jest.fn(),
    getManyAndCount: jest.fn(),
    getRawMany: jest.fn(),
    execute: jest.fn(),
  };
  for (const method of Object.values(builder).slice(0, 14)) {
    method.mockReturnValue(builder);
  }
  return builder;
};

const createManager = () => {
  const builder = createBuilder();
  const manager = {
    createQueryBuilder: jest.fn(() => builder),
    findOneBy: jest.fn(),
    findOne: jest.fn(),
    find: jest.fn(),
    save: jest.fn((_entity: unknown, value: unknown) => Promise.resolve(value)),
    update: jest.fn(),
  };
  return { builder, manager, asManager: manager as unknown as EntityManager };
};

describe('TypeOrmProductRepository', () => {
  it('returns a page ordered by name by default', async () => {
    const { builder, asManager } = createManager();
    builder.getManyAndCount.mockResolvedValue([[aProduct()], 13]);

    const page = await new TypeOrmProductRepository(asManager).findPage({
      page: 2,
      limit: 6,
      sortBy: 'name',
      order: 'asc',
    });

    expect(page).toEqual({
      items: [aProduct()],
      page: 2,
      limit: 6,
      totalItems: 13,
      totalPages: 3,
    });
    expect(builder.andWhere).not.toHaveBeenCalled();
    expect(builder.orderBy).toHaveBeenCalledWith('product.name', 'ASC');
    expect(builder.skip).toHaveBeenCalledWith(6);
    expect(builder.take).toHaveBeenCalledWith(6);
  });

  it('applies every filter as a bound parameter', async () => {
    const { builder, asManager } = createManager();
    builder.getManyAndCount.mockResolvedValue([[], 0]);

    await new TypeOrmProductRepository(asManager).findPage({
      page: 1,
      limit: 10,
      search: '50%_off',
      category: 'audio',
      minPriceInCents: 100,
      maxPriceInCents: 900,
      inStock: true,
      sortBy: 'price',
      order: 'desc',
    });

    expect(builder.andWhere).toHaveBeenCalledWith(
      '(product.name ILIKE :search OR product.description ILIKE :search)',
      { search: '%50\\%\\_off%' },
    );
    expect(builder.andWhere).toHaveBeenCalledWith(
      'product.category = :category',
      { category: 'audio' },
    );
    expect(builder.andWhere).toHaveBeenCalledWith(
      'product.priceInCents >= :min',
      { min: 100 },
    );
    expect(builder.andWhere).toHaveBeenCalledWith(
      'product.priceInCents <= :max',
      { max: 900 },
    );
    expect(builder.andWhere).toHaveBeenCalledWith('product.stock > 0');
    expect(builder.orderBy).toHaveBeenCalledWith(
      'product.priceInCents',
      'DESC',
    );
  });

  it('finds a product by id', async () => {
    const { manager, asManager } = createManager();
    manager.findOneBy.mockResolvedValue(aProduct());

    const product = await new TypeOrmProductRepository(asManager).findById(
      'product-1',
    );

    expect(product).toEqual(aProduct());
    expect(manager.findOneBy).toHaveBeenCalledWith(ProductEntity, {
      id: 'product-1',
    });
  });

  it('lists the distinct categories', async () => {
    const { builder, asManager } = createManager();
    builder.getRawMany.mockResolvedValue([
      { category: 'audio' },
      { category: 'home' },
    ]);

    const categories = await new TypeOrmProductRepository(
      asManager,
    ).listCategories();

    expect(categories).toEqual(['audio', 'home']);
  });

  it('takes stock only when there are enough units', async () => {
    const { builder, asManager } = createManager();
    const repository = new TypeOrmProductRepository(asManager);

    builder.execute.mockResolvedValueOnce({ affected: 1 });
    expect(await repository.decreaseStock('product-1', 2)).toBe(true);

    builder.execute.mockResolvedValueOnce({ affected: 0 });
    expect(await repository.decreaseStock('product-1', 2)).toBe(false);

    expect(builder.where).toHaveBeenCalledWith(
      'id = :id AND stock >= :quantity',
    );
    expect(builder.setParameters).toHaveBeenCalledWith({
      id: 'product-1',
      quantity: 2,
    });
    const [[{ stock }]] = builder.set.mock.calls as [[{ stock: () => string }]];
    expect(stock()).toBe('stock - :quantity');
  });
});

describe('TypeOrmCustomerRepository', () => {
  it('finds by id, finds by email and saves', async () => {
    const { manager, asManager } = createManager();
    const repository = new TypeOrmCustomerRepository(asManager);
    manager.findOneBy.mockResolvedValue(aCustomer());

    expect(await repository.findById('customer-1')).toEqual(aCustomer());
    expect(await repository.findByEmail('ada@example.com')).toEqual(
      aCustomer(),
    );
    expect(await repository.save(aCustomer())).toEqual(aCustomer());

    expect(manager.findOneBy).toHaveBeenCalledWith(CustomerEntity, {
      id: 'customer-1',
    });
    expect(manager.findOneBy).toHaveBeenCalledWith(CustomerEntity, {
      email: 'ada@example.com',
    });
    expect(manager.save).toHaveBeenCalledWith(CustomerEntity, aCustomer());
  });
});

describe('TypeOrmTransactionRepository', () => {
  const { items, ...row } = aTransaction();
  const lines = items.map((item) => ({
    ...item,
    transactionId: 'transaction-1',
  }));

  it('finds a transaction with its items, with and without a row lock', async () => {
    const { manager, asManager } = createManager();
    const repository = new TypeOrmTransactionRepository(asManager);
    manager.findOneBy.mockResolvedValue(row);
    manager.findOne.mockResolvedValue(row);
    manager.find.mockResolvedValue(lines);

    expect(await repository.findById('transaction-1')).toEqual(aTransaction());
    expect(await repository.findByIdForUpdate('transaction-1')).toEqual(
      aTransaction(),
    );

    expect(manager.findOne).toHaveBeenCalledWith(TransactionEntity, {
      where: { id: 'transaction-1' },
      lock: { mode: 'pessimistic_write' },
    });
    expect(manager.find).toHaveBeenCalledWith(TransactionItemEntity, {
      where: { transactionId: 'transaction-1' },
      order: { productName: 'ASC' },
    });
  });

  it('returns null, without looking for items, when it does not exist', async () => {
    const { manager, asManager } = createManager();
    const repository = new TypeOrmTransactionRepository(asManager);
    manager.findOneBy.mockResolvedValue(null);
    manager.findOne.mockResolvedValue(null);

    expect(await repository.findById('missing')).toBeNull();
    expect(await repository.findByIdForUpdate('missing')).toBeNull();
    expect(manager.find).not.toHaveBeenCalled();
  });

  it('refreshes updatedAt when saving', async () => {
    const { manager, asManager } = createManager();

    const saved = await new TypeOrmTransactionRepository(asManager).save(
      aTransaction(),
    );

    expect(saved.updatedAt.getTime()).toBeGreaterThan(
      aTransaction().updatedAt.getTime(),
    );
    expect(saved.items).toEqual([anItem()]);
    const [, savedRow] = manager.save.mock.calls[0];
    expect(savedRow).not.toHaveProperty('items');
  });

  it('stores the VAT of the order in the transaction row', async () => {
    const { manager, asManager } = createManager();

    const saved = await new TypeOrmTransactionRepository(asManager).save(
      aTransaction(),
    );

    const [entity, savedRow] = manager.save.mock.calls[0];
    expect(entity).toBe(TransactionEntity);
    expect(savedRow).toMatchObject({
      amountInCents: 20_000_000,
      vatInCents: 3_800_000,
      totalInCents: 24_850_000,
    });
    expect(saved.vatInCents).toBe(3_800_000);
  });

  it('maps the VAT to its own BIGINT column of the transactions table', () => {
    const column = getMetadataArgsStorage().columns.find(
      ({ target, propertyName }) =>
        target === TransactionEntity && propertyName === 'vatInCents',
    );

    expect(column?.options).toMatchObject({
      name: 'vat_in_cents',
      type: 'bigint',
      transformer: bigintToNumber,
    });
  });

  it('writes the items of an order once and never overwrites them', async () => {
    const { builder, asManager } = createManager();

    await new TypeOrmTransactionRepository(asManager).save(aTransaction());

    expect(builder.into).toHaveBeenCalledWith(TransactionItemEntity);
    expect(builder.values).toHaveBeenCalledWith(lines);
    expect(builder.orIgnore).toHaveBeenCalled();
    expect(builder.execute).toHaveBeenCalled();
  });

  it('claims a pending transaction only once', async () => {
    const { manager, asManager } = createManager();
    const repository = new TypeOrmTransactionRepository(asManager);
    const card = { brand: 'VISA', lastFour: '4242' };

    manager.update.mockResolvedValueOnce({ affected: 1 });
    expect(await repository.claimForPayment('transaction-1', card)).toBe(true);

    manager.update.mockResolvedValueOnce({ affected: 0 });
    expect(await repository.claimForPayment('transaction-1', card)).toBe(false);

    const [entity, where, changes] = manager.update.mock.calls[0] as [
      unknown,
      Record<string, unknown>,
      Record<string, unknown>,
    ];
    expect(entity).toBe(TransactionEntity);
    expect(where).toMatchObject({ id: 'transaction-1', status: 'PENDING' });
    expect(changes).toMatchObject({ cardBrand: 'VISA', cardLastFour: '4242' });
    expect(changes.paymentStartedAt).toBeInstanceOf(Date);
  });
});

describe('TypeOrmDeliveryRepository', () => {
  it('finds by id, finds by transaction and saves', async () => {
    const { manager, asManager } = createManager();
    const repository = new TypeOrmDeliveryRepository(asManager);
    manager.findOneBy.mockResolvedValue(aDelivery());

    expect(await repository.findById('delivery-1')).toEqual(aDelivery());
    expect(await repository.findByTransactionId('transaction-1')).toEqual(
      aDelivery(),
    );
    expect(await repository.save(aDelivery())).toEqual(aDelivery());

    expect(manager.findOneBy).toHaveBeenCalledWith(DeliveryEntity, {
      transactionId: 'transaction-1',
    });
  });
});

describe('TypeOrmUnitOfWork', () => {
  it('runs the work with repositories bound to one database transaction', async () => {
    const { manager, asManager } = createManager();
    manager.findOneBy.mockResolvedValue(aProduct());
    const dataSource = {
      transaction: jest.fn((work: (m: EntityManager) => Promise<unknown>) =>
        work(asManager),
      ),
    };

    const product = await new TypeOrmUnitOfWork(
      dataSource as unknown as DataSource,
    ).run(({ products }) => products.findById('product-1'));

    expect(product).toEqual(aProduct());
    expect(dataSource.transaction).toHaveBeenCalledTimes(1);
  });
});

describe('mapping helpers', () => {
  it('escapes LIKE wildcards', () => {
    expect(escapeLike('100%_real\\')).toBe('100\\%\\_real\\\\');
  });

  it('converts BIGINT columns to numbers', () => {
    expect(bigintToNumber.from('34990000')).toBe(34_990_000);
    expect(bigintToNumber.from(null)).toBeNull();
    expect(bigintToNumber.to(5)).toBe(5);
  });
});
