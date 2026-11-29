import { Delivery } from './delivery';
import { OrderAmounts } from './pricing';

export const TransactionStatus = {
  PENDING: 'PENDING',
  APPROVED: 'APPROVED',
  DECLINED: 'DECLINED',
  VOIDED: 'VOIDED',
  ERROR: 'ERROR',
} as const;
export type TransactionStatus =
  (typeof TransactionStatus)[keyof typeof TransactionStatus];

export interface Transaction extends OrderAmounts {
  id: string;
  reference: string;
  customerId: string;
  productId: string;
  quantity: number;
  currency: string;
  status: TransactionStatus;
  statusMessage: string | null;
  gatewayTransactionId: string | null;
  cardBrand: string | null;
  cardLastFour: string | null;
  paymentStartedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

export interface TransactionDetails {
  transaction: Transaction;
  delivery: Delivery;
}

export const isFinal = (status: TransactionStatus): boolean =>
  status !== TransactionStatus.PENDING;
