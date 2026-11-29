import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { Customer, normalizeEmail } from '../../domain/customer';
import { DeliveryAddress, DeliveryStatus } from '../../domain/delivery';
import { AppError, appError } from '../../domain/errors';
import { calculateAmounts } from '../../domain/pricing';
import type { CheckoutFees } from '../../domain/pricing';
import { Product, ensureStock } from '../../domain/product';
import {
  TransactionDetails,
  TransactionStatus,
} from '../../domain/transaction';
import { Railway, Result, err, ok } from '../../shared/result';
import type { ProductRepository, UnitOfWork } from '../ports/repositories';
import {
  CHECKOUT_FEES,
  PRODUCT_REPOSITORY,
  UNIT_OF_WORK,
} from '../ports/tokens';

export interface CreateTransactionCommand {
  productId: string;
  quantity: number;
  customer: Omit<Customer, 'id'>;
  delivery: DeliveryAddress;
}

const buildReference = (): string =>
  `ORD-${Date.now()}-${randomUUID().slice(0, 8).toUpperCase()}`;

/** Step 5.1 of the checkout: registers the order as a PENDING transaction. */
@Injectable()
export class CreateTransactionUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(CHECKOUT_FEES) private readonly fees: CheckoutFees,
  ) {}

  execute(
    command: CreateTransactionCommand,
  ): Promise<Result<TransactionDetails, AppError>> {
    return Railway.from(this.findProduct(command.productId))
      .andThen((product) => ensureStock(product, command.quantity))
      .map((product) => this.registerOrder(product, command))
      .toResult();
  }

  private async findProduct(id: string): Promise<Result<Product, AppError>> {
    const product = await this.products.findById(id);
    return product
      ? ok(product)
      : err(appError('NOT_FOUND', `Product ${id} not found`));
  }

  private registerOrder(
    product: Product,
    command: CreateTransactionCommand,
  ): Promise<TransactionDetails> {
    const email = normalizeEmail(command.customer.email);
    const now = new Date();

    return this.unitOfWork.run(
      async ({ customers, transactions, deliveries }) => {
        const known = await customers.findByEmail(email);
        const customer = await customers.save({
          id: known?.id ?? randomUUID(),
          fullName: command.customer.fullName.trim(),
          phone: command.customer.phone.trim(),
          email,
        });

        const transaction = await transactions.save({
          id: randomUUID(),
          reference: buildReference(),
          customerId: customer.id,
          productId: product.id,
          quantity: command.quantity,
          currency: product.currency,
          ...calculateAmounts(
            product.priceInCents,
            command.quantity,
            this.fees,
          ),
          status: TransactionStatus.PENDING,
          statusMessage: null,
          gatewayTransactionId: null,
          cardBrand: null,
          cardLastFour: null,
          paymentStartedAt: null,
          createdAt: now,
          updatedAt: now,
        });

        const delivery = await deliveries.save({
          id: randomUUID(),
          transactionId: transaction.id,
          customerId: customer.id,
          status: DeliveryStatus.PENDING,
          ...command.delivery,
        });

        return { transaction, delivery };
      },
    );
  }
}
