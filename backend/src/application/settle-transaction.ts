import { DeliveryStatus } from '../domain/delivery';
import { OrderItem } from '../domain/order';
import {
  TransactionDetails,
  TransactionStatus,
  isFinal,
} from '../domain/transaction';
import { GatewayPayment } from './ports/payment-gateway';
import { UnitOfWork } from './ports/repositories';

const sortByProduct = (items: OrderItem[]): OrderItem[] =>
  [...items].sort((a, b) => a.productId.localeCompare(b.productId));

/**
 * Applies the gateway result to an order in one atomic step:
 * updates the transaction, assigns (or cancels) the delivery and takes the
 * units of every item from stock. If a product ran out in the meantime, the
 * rest is still taken and the delivery waits for restock (BACKORDERED). Safe to call more than once: a transaction that already
 * reached a final status is returned untouched.
 */
export const settleTransaction = (
  unitOfWork: UnitOfWork,
  transactionId: string,
  payment: GatewayPayment,
): Promise<TransactionDetails> =>
  unitOfWork.run(async ({ transactions, deliveries, products }) => {
    const transaction = await transactions.findByIdForUpdate(transactionId);
    const delivery = await deliveries.findByTransactionId(transactionId);
    if (!transaction || !delivery) {
      throw new Error(`Transaction ${transactionId} has no order data`);
    }
    if (isFinal(transaction.status)) {
      return { transaction, delivery };
    }

    const updated = await transactions.save({
      ...transaction,
      status: payment.status,
      statusMessage: payment.statusMessage,
      gatewayTransactionId: payment.id ?? transaction.gatewayTransactionId,
    });
    if (!isFinal(payment.status)) {
      return { transaction: updated, delivery };
    }

    let deliveryStatus: DeliveryStatus = DeliveryStatus.CANCELLED;
    if (payment.status === TransactionStatus.APPROVED) {
      deliveryStatus = DeliveryStatus.ASSIGNED;
      // Always in the same order, so two orders sharing products cannot
      // lock each other while taking their units.
      for (const item of sortByProduct(transaction.items)) {
        const taken = await products.decreaseStock(
          item.productId,
          item.quantity,
        );
        if (!taken) {
          deliveryStatus = DeliveryStatus.BACKORDERED;
        }
      }
    }

    return {
      transaction: updated,
      delivery: await deliveries.save({ ...delivery, status: deliveryStatus }),
    };
  });
