export interface CheckoutFees {
  baseFeeInCents: number;
  deliveryFeeInCents: number;
}

/** Colombian VAT (IVA), charged over the base value of the products. */
export const VAT_RATE = 0.19;

export interface OrderAmounts {
  /** Base value of the products: sum of unit price by quantity. */
  amountInCents: number;
  /** VAT over `amountInCents` only; the fees do not pay it. */
  vatInCents: number;
  baseFeeInCents: number;
  deliveryFeeInCents: number;
  /** Products + VAT + base fee + delivery fee. */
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
  // Money stays in whole cents, so the VAT is rounded to the nearest one.
  const vatInCents = Math.round(amountInCents * VAT_RATE);
  return {
    amountInCents,
    vatInCents,
    baseFeeInCents: fees.baseFeeInCents,
    deliveryFeeInCents: fees.deliveryFeeInCents,
    totalInCents:
      amountInCents +
      vatInCents +
      fees.baseFeeInCents +
      fees.deliveryFeeInCents,
  };
};
