import { Inject, Injectable } from '@nestjs/common';
import { AppError, appError } from '../../domain/errors';
import { TransactionDetails, isFinal } from '../../domain/transaction';
import { Railway, Result, err, ok } from '../../shared/result';
import type { PaymentGateway } from '../ports/payment-gateway';
import type {
  DeliveryRepository,
  TransactionRepository,
  UnitOfWork,
} from '../ports/repositories';
import {
  DELIVERY_REPOSITORY,
  PAYMENT_GATEWAY,
  TRANSACTION_REPOSITORY,
  UNIT_OF_WORK,
} from '../ports/tokens';
import { settleTransaction } from '../settle-transaction';

/**
 * Returns a transaction. If the gateway had not decided yet when the payment
 * was sent, the status is refreshed here, which lets the client recover the
 * result after a page refresh.
 */
@Injectable()
export class GetTransactionUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepository,
    @Inject(DELIVERY_REPOSITORY)
    private readonly deliveries: DeliveryRepository,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
  ) {}

  execute(id: string): Promise<Result<TransactionDetails, AppError>> {
    return Railway.from(this.find(id))
      .map((details) => this.syncWithGateway(details))
      .toResult();
  }

  private async find(
    id: string,
  ): Promise<Result<TransactionDetails, AppError>> {
    const [transaction, delivery] = await Promise.all([
      this.transactions.findById(id),
      this.deliveries.findByTransactionId(id),
    ]);
    return transaction && delivery
      ? ok({ transaction, delivery })
      : err(appError('NOT_FOUND', `Transaction ${id} not found`));
  }

  private async syncWithGateway(
    details: TransactionDetails,
  ): Promise<TransactionDetails> {
    const { id, status, gatewayTransactionId } = details.transaction;
    if (isFinal(status) || !gatewayTransactionId) {
      return details;
    }
    const payment = await this.gateway.getPayment(gatewayTransactionId);
    if (!payment.ok || !isFinal(payment.value.status)) {
      return details;
    }
    return settleTransaction(this.unitOfWork, id, payment.value);
  }
}
