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

export class OrderItemResponseDto {
  productId!: string;
  /** Name of the product when the order was priced. */
  productName!: string;
  unitPriceInCents!: number;
  quantity!: number;
}

export class QuoteDto {
  items!: OrderItemResponseDto[];
  currency!: string;
  /** Base value of the products, before VAT and fees. */
  amountInCents!: number;
  /** VAT (IVA, 19%) over the base value of the products. */
  vatInCents!: number;
  baseFeeInCents!: number;
  deliveryFeeInCents!: number;
  /** Products + VAT + base fee + delivery fee. */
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
  customerId!: string;
  /** The products bought, with the price they had when the order was made. */
  items!: OrderItemResponseDto[];
  currency!: string;
  /** Base value of the products, before VAT and fees. */
  amountInCents!: number;
  /** VAT (IVA, 19%) over the base value of the products. */
  vatInCents!: number;
  baseFeeInCents!: number;
  deliveryFeeInCents!: number;
  /** Products + VAT + base fee + delivery fee. */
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
  customerId: transaction.customerId,
  items: transaction.items,
  currency: transaction.currency,
  amountInCents: transaction.amountInCents,
  vatInCents: transaction.vatInCents,
  baseFeeInCents: transaction.baseFeeInCents,
  deliveryFeeInCents: transaction.deliveryFeeInCents,
  totalInCents: transaction.totalInCents,
  cardBrand: transaction.cardBrand,
  cardLastFour: transaction.cardLastFour,
  createdAt: transaction.createdAt,
  updatedAt: transaction.updatedAt,
  delivery,
});
