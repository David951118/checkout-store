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

export interface PricedLine {
  unitPriceInCents: number;
  quantity: number;
}

/** Amounts are always computed server side; the client never sends prices. */
export const calculateAmounts = (
  lines: PricedLine[],
  fees: CheckoutFees,
): OrderAmounts => {
  const amountInCents = lines.reduce(
    (sum, line) => sum + line.unitPriceInCents * line.quantity,
    0,
  );
  return {
    amountInCents,
    baseFeeInCents: fees.baseFeeInCents,
    deliveryFeeInCents: fees.deliveryFeeInCents,
    totalInCents: amountInCents + fees.baseFeeInCents + fees.deliveryFeeInCents,
  };
};
