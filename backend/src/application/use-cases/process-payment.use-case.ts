import { Inject, Injectable } from '@nestjs/common';
import { Customer } from '../../domain/customer';
import { AppError, appError } from '../../domain/errors';
import { ensureStock } from '../../domain/product';
import {
  Transaction,
  TransactionDetails,
  TransactionStatus,
  isFinal,
} from '../../domain/transaction';
import { Railway, Result, err, ok } from '../../shared/result';
import type {
  GatewayPayment,
  PaymentGateway,
  PaymentPolling,
} from '../ports/payment-gateway';
import type {
  CardSummary,
  CustomerRepository,
  ProductRepository,
  TransactionRepository,
  UnitOfWork,
} from '../ports/repositories';
import {
  CUSTOMER_REPOSITORY,
  PAYMENT_GATEWAY,
  PAYMENT_POLLING,
  PRODUCT_REPOSITORY,
  TRANSACTION_REPOSITORY,
  UNIT_OF_WORK,
} from '../ports/tokens';
import { settleTransaction } from '../settle-transaction';

export interface ProcessPaymentCommand {
  transactionId: string;
  cardToken: string;
  card: CardSummary;
  installments: number;
  acceptanceToken: string;
  personalDataAuthToken?: string;
}

interface PayableOrder {
  transaction: Transaction;
  customer: Customer;
}

const sleep = (ms: number): Promise<void> =>
  new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Steps 5.2 and 5.3 of the checkout: charges the card through the payment
 * gateway and settles the order (transaction result, delivery and stock).
 *
 * A failed charge is not an error of this use case: the order is settled with
 * the failed status and returned, so the client can show the final result.
 */
@Injectable()
export class ProcessPaymentUseCase {
  constructor(
    @Inject(TRANSACTION_REPOSITORY)
    private readonly transactions: TransactionRepository,
    @Inject(CUSTOMER_REPOSITORY)
    private readonly customers: CustomerRepository,
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
    @Inject(UNIT_OF_WORK) private readonly unitOfWork: UnitOfWork,
    @Inject(PAYMENT_GATEWAY) private readonly gateway: PaymentGateway,
    @Inject(PAYMENT_POLLING) private readonly polling: PaymentPolling,
  ) {}

  execute(
    command: ProcessPaymentCommand,
  ): Promise<Result<TransactionDetails, AppError>> {
    return Railway.from(this.findPayableOrder(command.transactionId))
      .andThen((order) => this.ensureStockIsStillAvailable(order))
      .andThen((order) => this.claim(order, command.card))
      .map((order) => this.charge(order, command))
      .map((payment) => this.waitForFinalStatus(payment))
      .map((payment) =>
        settleTransaction(this.unitOfWork, command.transactionId, payment),
      )
      .toResult();
  }

  private async findPayableOrder(
    id: string,
  ): Promise<Result<PayableOrder, AppError>> {
    const transaction = await this.transactions.findById(id);
    if (!transaction) {
      return err(appError('NOT_FOUND', `Transaction ${id} not found`));
    }
    if (isFinal(transaction.status) || transaction.paymentStartedAt) {
      return err(
        appError('CONFLICT', 'This transaction was already sent to payment'),
      );
    }
    const customer = await this.customers.findById(transaction.customerId);
    if (!customer) {
      return err(appError('NOT_FOUND', 'The customer of this order is gone'));
    }
    return ok({ transaction, customer });
  }

  private async ensureStockIsStillAvailable(
    order: PayableOrder,
  ): Promise<Result<PayableOrder, AppError>> {
    for (const { productId, quantity } of order.transaction.items) {
      const product = await this.products.findById(productId);
      if (!product) {
        return err(appError('NOT_FOUND', `Product ${productId} not found`));
      }
      const stock = ensureStock(product, quantity);
      if (!stock.ok) {
        return stock;
      }
    }
    return ok(order);
  }

  private async claim(
    order: PayableOrder,
    card: CardSummary,
  ): Promise<Result<PayableOrder, AppError>> {
    const claimed = await this.transactions.claimForPayment(
      order.transaction.id,
      card,
    );
    return claimed
      ? ok(order)
      : err(appError('CONFLICT', 'This transaction is already being paid'));
  }

  private async charge(
    { transaction, customer }: PayableOrder,
    command: ProcessPaymentCommand,
  ): Promise<GatewayPayment> {
    const charged = await this.gateway.charge({
      reference: transaction.reference,
      amountInCents: transaction.totalInCents,
      currency: transaction.currency,
      customerEmail: customer.email,
      cardToken: command.cardToken,
      installments: command.installments,
      acceptanceToken: command.acceptanceToken,
      personalDataAuthToken: command.personalDataAuthToken,
    });
    return charged.ok
      ? charged.value
      : {
          id: null,
          status: TransactionStatus.ERROR,
          statusMessage: charged.error.message,
        };
  }

  /** Card payments are asynchronous: poll until the gateway decides. */
  private async waitForFinalStatus(
    payment: GatewayPayment,
  ): Promise<GatewayPayment> {
    let current = payment;
    for (
      let attempt = 0;
      attempt < this.polling.attempts && current.id && !isFinal(current.status);
      attempt++
    ) {
      await sleep(this.polling.delayMs);
      const refreshed = await this.gateway.getPayment(current.id);
      if (refreshed.ok) {
        current = refreshed.value;
      }
    }
    return current;
  }
}
