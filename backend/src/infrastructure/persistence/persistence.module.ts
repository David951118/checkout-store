import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import {
  CUSTOMER_REPOSITORY,
  DELIVERY_REPOSITORY,
  PRODUCT_REPOSITORY,
  TRANSACTION_REPOSITORY,
  UNIT_OF_WORK,
} from '../../application/ports/tokens';
import { Env } from '../config/env';
import { InitSchema1700000000000 } from './migrations/1700000000000-init-schema';
import { SeedProducts1700000000001 } from './migrations/1700000000001-seed-products';
import { TransactionItems1700000000002 } from './migrations/1700000000002-transaction-items';
import { TransactionVat1700000000003 } from './migrations/1700000000003-transaction-vat';
import { ORM_ENTITIES } from './orm-entities';
import {
  TypeOrmCustomerRepository,
  TypeOrmDeliveryRepository,
  TypeOrmProductRepository,
  TypeOrmTransactionRepository,
  TypeOrmUnitOfWork,
} from './typeorm-repositories';

const fromDataSource = <T>(
  token: symbol,
  build: (dataSource: DataSource) => T,
) => ({ provide: token, inject: [DataSource], useFactory: build });

const providers = [
  fromDataSource(
    PRODUCT_REPOSITORY,
    (ds) => new TypeOrmProductRepository(ds.manager),
  ),
  fromDataSource(
    CUSTOMER_REPOSITORY,
    (ds) => new TypeOrmCustomerRepository(ds.manager),
  ),
  fromDataSource(
    TRANSACTION_REPOSITORY,
    (ds) => new TypeOrmTransactionRepository(ds.manager),
  ),
  fromDataSource(
    DELIVERY_REPOSITORY,
    (ds) => new TypeOrmDeliveryRepository(ds.manager),
  ),
  fromDataSource(UNIT_OF_WORK, (ds) => new TypeOrmUnitOfWork(ds)),
];

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (config: ConfigService<Env, true>) => ({
        type: 'postgres' as const,
        url: config.get('DATABASE_URL', { infer: true }),
        ssl: config.get('DATABASE_SSL', { infer: true })
          ? { rejectUnauthorized: false }
          : false,
        entities: ORM_ENTITIES,
        migrations: [
          InitSchema1700000000000,
          SeedProducts1700000000001,
          TransactionItems1700000000002,
          TransactionVat1700000000003,
        ],
        migrationsRun: true,
        synchronize: false,
      }),
    }),
  ],
  providers,
  exports: providers.map((provider) => provider.provide),
})
export class PersistenceModule {}
