export const DeliveryStatus = {
  /** Waiting for the payment result. */
  PENDING: 'PENDING',
  /** Payment approved and units taken from stock. */
  ASSIGNED: 'ASSIGNED',
  /** Payment approved but the stock ran out in the meantime. */
  BACKORDERED: 'BACKORDERED',
  /** Payment failed. */
  CANCELLED: 'CANCELLED',
} as const;
export type DeliveryStatus =
  (typeof DeliveryStatus)[keyof typeof DeliveryStatus];

export interface DeliveryAddress {
  address: string;
  city: string;
  region: string;
  postalCode: string | null;
}

export interface Delivery extends DeliveryAddress {
  id: string;
  transactionId: string;
  customerId: string;
  status: DeliveryStatus;
}

export const canChangeAddress = (delivery: Delivery): boolean =>
  delivery.status === DeliveryStatus.PENDING ||
  delivery.status === DeliveryStatus.ASSIGNED;
