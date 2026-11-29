export interface CheckoutFees {
  baseFeeInCents: number;
  deliveryFeeInCents: number;
}

export interface OrderAmounts {
  amountInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  totalInCents: number;
}

/** Amounts are always computed server side; the client never sends prices. */
export const calculateAmounts = (
  unitPriceInCents: number,
  quantity: number,
  fees: CheckoutFees,
): OrderAmounts => {
  const amountInCents = unitPriceInCents * quantity;
  return {
    amountInCents,
    baseFeeInCents: fees.baseFeeInCents,
    deliveryFeeInCents: fees.deliveryFeeInCents,
    totalInCents: amountInCents + fees.baseFeeInCents + fees.deliveryFeeInCents,
  };
};
