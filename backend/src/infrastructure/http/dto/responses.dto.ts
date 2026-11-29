import { ApiProperty } from '@nestjs/swagger';
import { DeliveryStatus } from '../../../domain/delivery';
import {
  TransactionDetails,
  TransactionStatus,
} from '../../../domain/transaction';

export class ProductDto {
  id!: string;
  name!: string;
  description!: string;
  category!: string;
  priceInCents!: number;
  currency!: string;
  /** Units available. */
  stock!: number;
  imageUrl!: string;
}

export class ProductCatalogDto {
  items!: ProductDto[];
  page!: number;
  limit!: number;
  totalItems!: number;
  totalPages!: number;
  /** Every category in the store, to build the filter. */
  categories!: string[];
}

export class QuoteDto {
  productId!: string;
  quantity!: number;
  currency!: string;
  amountInCents!: number;
  baseFeeInCents!: number;
  deliveryFeeInCents!: number;
  totalInCents!: number;
}

export class CustomerResponseDto {
  id!: string;
  fullName!: string;
  email!: string;
  phone!: string;
}

export class DeliveryDto {
  id!: string;
  transactionId!: string;
  customerId!: string;
  @ApiProperty({ enum: Object.values(DeliveryStatus) })
  status!: DeliveryStatus;
  address!: string;
  city!: string;
  region!: string;
  postalCode!: string | null;
}

export class TransactionDto {
  id!: string;
  /** Human readable transaction number. */
  reference!: string;
  @ApiProperty({ enum: Object.values(TransactionStatus) })
  status!: TransactionStatus;
  statusMessage!: string | null;
  productId!: string;
  customerId!: string;
  quantity!: number;
  currency!: string;
  amountInCents!: number;
  baseFeeInCents!: number;
  deliveryFeeInCents!: number;
  totalInCents!: number;
  cardBrand!: string | null;
  cardLastFour!: string | null;
  createdAt!: Date;
  updatedAt!: Date;
  delivery!: DeliveryDto;
}

/** Internal fields (gateway id, payment claim) are not exposed. */
export const toTransactionDto = ({
  transaction,
  delivery,
}: TransactionDetails): TransactionDto => ({
  id: transaction.id,
  reference: transaction.reference,
  status: transaction.status,
  statusMessage: transaction.statusMessage,
  productId: transaction.productId,
  customerId: transaction.customerId,
  quantity: transaction.quantity,
  currency: transaction.currency,
  amountInCents: transaction.amountInCents,
  baseFeeInCents: transaction.baseFeeInCents,
  deliveryFeeInCents: transaction.deliveryFeeInCents,
  totalInCents: transaction.totalInCents,
  cardBrand: transaction.cardBrand,
  cardLastFour: transaction.cardLastFour,
  createdAt: transaction.createdAt,
  updatedAt: transaction.updatedAt,
  delivery,
});
