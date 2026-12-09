import { Column, Entity, PrimaryColumn, ValueTransformer } from 'typeorm';
import type { DeliveryStatus } from '../../domain/delivery';
import type { TransactionStatus } from '../../domain/transaction';

/** PostgreSQL returns BIGINT as string; money in cents fits a JS number. */
export const bigintToNumber: ValueTransformer = {
  to: (value: number) => value,
  from: (value: string | null) => (value === null ? null : Number(value)),
};

const money = (name: string) =>
  Column({ name, type: 'bigint', transformer: bigintToNumber });

@Entity('products')
export class ProductEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column() name!: string;
  @Column('text') description!: string;
  @Column() category!: string;
  @money('price_in_cents') priceInCents!: number;
  @Column() currency!: string;
  @Column('int') stock!: number;
  @Column({ name: 'image_url' }) imageUrl!: string;
}

@Entity('customers')
export class CustomerEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column({ name: 'full_name' }) fullName!: string;
  @Column() email!: string;
  @Column() phone!: string;
}

@Entity('transactions')
export class TransactionEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column() reference!: string;
  @Column({ name: 'customer_id', type: 'uuid' }) customerId!: string;
  @Column() currency!: string;
  @money('amount_in_cents') amountInCents!: number;
  @money('vat_in_cents') vatInCents!: number;
  @money('base_fee_in_cents') baseFeeInCents!: number;
  @money('delivery_fee_in_cents') deliveryFeeInCents!: number;
  @money('total_in_cents') totalInCents!: number;
  @Column({ type: 'varchar' }) status!: TransactionStatus;
  @Column({ name: 'status_message', type: 'varchar', nullable: true })
  statusMessage!: string | null;
  @Column({ name: 'gateway_transaction_id', type: 'varchar', nullable: true })
  gatewayTransactionId!: string | null;
  @Column({ name: 'card_brand', type: 'varchar', nullable: true })
  cardBrand!: string | null;
  @Column({ name: 'card_last_four', type: 'varchar', nullable: true })
  cardLastFour!: string | null;
  @Column({ name: 'payment_started_at', type: 'timestamptz', nullable: true })
  paymentStartedAt!: Date | null;
  @Column({ name: 'created_at', type: 'timestamptz' }) createdAt!: Date;
  @Column({ name: 'updated_at', type: 'timestamptz' }) updatedAt!: Date;
}

@Entity('transaction_items')
export class TransactionItemEntity {
  @PrimaryColumn({ name: 'transaction_id', type: 'uuid' })
  transactionId!: string;
  @PrimaryColumn({ name: 'product_id', type: 'uuid' }) productId!: string;
  @Column({ name: 'product_name' }) productName!: string;
  @money('unit_price_in_cents') unitPriceInCents!: number;
  @Column('int') quantity!: number;
}

@Entity('deliveries')
export class DeliveryEntity {
  @PrimaryColumn('uuid') id!: string;
  @Column({ name: 'transaction_id', type: 'uuid' }) transactionId!: string;
  @Column({ name: 'customer_id', type: 'uuid' }) customerId!: string;
  @Column({ type: 'varchar' }) status!: DeliveryStatus;
  @Column() address!: string;
  @Column() city!: string;
  @Column() region!: string;
  @Column({ name: 'postal_code', type: 'varchar', nullable: true })
  postalCode!: string | null;
}

export const ORM_ENTITIES = [
  ProductEntity,
  CustomerEntity,
  TransactionEntity,
  TransactionItemEntity,
  DeliveryEntity,
];
