import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import type { PaymentPolling } from './application/ports/payment-gateway';
import {
  CHECKOUT_FEES,
  PAYMENT_GATEWAY,
  PAYMENT_POLLING,
} from './application/ports/tokens';
import { CreateTransactionUseCase } from './application/use-cases/create-transaction.use-case';
import {
  GetCustomerUseCase,
  GetDeliveryUseCase,
  UpdateDeliveryAddressUseCase,
} from './application/use-cases/customers-deliveries.use-cases';
import { GetTransactionUseCase } from './application/use-cases/get-transaction.use-case';
import { ProcessPaymentUseCase } from './application/use-cases/process-payment.use-case';
import {
  GetProductUseCase,
  GetQuoteUseCase,
  ListProductsUseCase,
} from './application/use-cases/products.use-cases';
import type { CheckoutFees } from './domain/pricing';
import { Env, validateEnv } from './infrastructure/config/env';
import { HttpPaymentGateway } from './infrastructure/gateway/http-payment-gateway';
import {
  CustomersController,
  DeliveriesController,
  HealthController,
} from './infrastructure/http/controllers/customers-deliveries.controller';
import {
  ProductsController,
  QuotesController,
} from './infrastructure/http/controllers/products.controller';
import { TransactionsController } from './infrastructure/http/controllers/transactions.controller';
import { PersistenceModule } from './infrastructure/persistence/persistence.module';

type Config = ConfigService<Env, true>;

/** Composition root: wires the driving and driven adapters to the use cases. */
@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, validate: validateEnv }),
    ThrottlerModule.forRoot([{ ttl: 60_000, limit: 120 }]),
    PersistenceModule,
  ],
  controllers: [
    ProductsController,
    QuotesController,
    TransactionsController,
    CustomersController,
    DeliveriesController,
    HealthController,
  ],
  providers: [
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    {
      provide: PAYMENT_GATEWAY,
      inject: [ConfigService],
      useFactory: (config: Config) =>
        new HttpPaymentGateway({
          baseUrl: config.get('PAYMENT_GATEWAY_URL', { infer: true }),
          privateKey: config.get('PAYMENT_GATEWAY_PRIVATE_KEY', {
            infer: true,
          }),
          integritySecret: config.get('PAYMENT_GATEWAY_INTEGRITY_SECRET', {
            infer: true,
          }),
          timeoutMs: config.get('PAYMENT_GATEWAY_TIMEOUT_MS', { infer: true }),
        }),
    },
    {
      provide: CHECKOUT_FEES,
      inject: [ConfigService],
      useFactory: (config: Config): CheckoutFees => ({
        baseFeeInCents: config.get('BASE_FEE_IN_CENTS', { infer: true }),
        deliveryFeeInCents: config.get('DELIVERY_FEE_IN_CENTS', {
          infer: true,
        }),
      }),
    },
    {
      provide: PAYMENT_POLLING,
      inject: [ConfigService],
      useFactory: (config: Config): PaymentPolling => ({
        attempts: config.get('PAYMENT_POLL_ATTEMPTS', { infer: true }),
        delayMs: config.get('PAYMENT_POLL_DELAY_MS', { infer: true }),
      }),
    },
    ListProductsUseCase,
    GetProductUseCase,
    GetQuoteUseCase,
    CreateTransactionUseCase,
    ProcessPaymentUseCase,
    GetTransactionUseCase,
    GetCustomerUseCase,
    GetDeliveryUseCase,
    UpdateDeliveryAddressUseCase,
  ],
})
export class AppModule {}
