import { randomUUID } from 'node:crypto';
import { Inject, Injectable } from '@nestjs/common';
import { Customer, normalizeEmail } from '../../domain/customer';
import { DeliveryAddress, DeliveryStatus } from '../../domain/delivery';
import { AppError } from '../../domain/errors';
import { RequestedItem } from '../../domain/order';
import { calculateAmounts } from '../../domain/pricing';
import type { CheckoutFees } from '../../domain/pricing';
import {
  TransactionDetails,
  TransactionStatus,
} from '../../domain/transaction';
import { Railway, Result } from '../../shared/result';
import type { ProductRepository, UnitOfWork } from '../ports/repositories';
import {
  CHECKOUT_FEES,
  PRODUCT_REPOSITORY,
  UNIT_OF_WORK,
} from '../ports/tokens';
import { ResolvedOrder, resolveOrderItems } from '../resolve-order-items';

export interface CreateTransactionCommand {
  items: RequestedItem[];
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
    return Railway.from(resolveOrderItems(this.products, command.items))
      .map((order) => this.registerOrder(order, command))
      .toResult();
  }

  private registerOrder(
    { items, currency }: ResolvedOrder,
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
          items,
          currency,
          ...calculateAmounts(items, this.fees),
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
