import { aDelivery, aProduct, anItem, fees } from '../testing/in-memory';
import { normalizeEmail } from './customer';
import { canChangeAddress } from './delivery';
import {
  MAX_LINES_PER_ORDER,
  buildOrderItem,
  validateRequestedItems,
} from './order';
import { buildPage } from './pagination';
import { VAT_RATE, calculateAmounts } from './pricing';
import { MAX_UNITS_PER_ORDER, ensureStock } from './product';
import { isFinal } from './transaction';

describe('ensureStock', () => {
  it('accepts a quantity covered by the stock', () => {
    const product = aProduct({ stock: 3 });
    expect(ensureStock(product, 3)).toEqual({ ok: true, value: product });
  });

  it.each([0, -1, 1.5])('rejects the invalid quantity %p', (quantity) => {
    const result = ensureStock(aProduct(), quantity);
    expect(result).toMatchObject({ ok: false, error: { kind: 'VALIDATION' } });
  });

  it('rejects more units than the order limit', () => {
    const result = ensureStock(
      aProduct({ stock: 100 }),
      MAX_UNITS_PER_ORDER + 1,
    );
    expect(result).toMatchObject({ ok: false, error: { kind: 'VALIDATION' } });
  });

  it('rejects a quantity above the stock', () => {
    const result = ensureStock(aProduct({ stock: 1 }), 2);
    expect(result).toMatchObject({
      ok: false,
      error: { kind: 'INSUFFICIENT_STOCK' },
    });
  });
});

describe('calculateAmounts', () => {
  const noFees = { baseFeeInCents: 0, deliveryFeeInCents: 0 };
  const lineOf = (unitPriceInCents: number, quantity = 1) => ({
    unitPriceInCents,
    quantity,
  });

  it('adds the VAT, the base fee and the delivery fee to the products amount', () => {
    expect(calculateAmounts([anItem()], fees)).toEqual({
      amountInCents: 20_000_000,
      vatInCents: 3_800_000,
      baseFeeInCents: 250_000,
      deliveryFeeInCents: 800_000,
      totalInCents: 24_850_000,
    });
  });

  it('uses the Colombian VAT rate of 19%', () => {
    expect(VAT_RATE).toBe(0.19);
    expect(calculateAmounts([lineOf(10_000)], noFees).vatInCents).toBe(1_900);
  });

  it('charges the VAT over the products only, never over the fees', () => {
    const withFees = calculateAmounts([anItem()], fees);
    const withoutFees = calculateAmounts([anItem()], noFees);

    expect(withFees.vatInCents).toBe(withoutFees.vatInCents);
    expect(withFees.vatInCents).toBe(3_800_000);
    expect(withFees.amountInCents).toBe(20_000_000);
  });

  it('includes the VAT in the total', () => {
    const amounts = calculateAmounts([anItem()], fees);

    expect(amounts.totalInCents).toBe(
      amounts.amountInCents +
        amounts.vatInCents +
        amounts.baseFeeInCents +
        amounts.deliveryFeeInCents,
    );
    expect(calculateAmounts([lineOf(10_000)], noFees).totalInCents).toBe(
      11_900,
    );
  });

  it.each([
    // 19% of the base is not always a whole number of cents.
    [99, 19], // 18.81
    [50, 10], // 9.5
    [10, 2], // 1.9
    [1, 0], // 0.19
    [3, 1], // 0.57
    [12_345, 2_346], // 2345.55
    [34_990_000, 6_648_100],
  ])('rounds the VAT of %p cents to %p whole cents', (amount, vat) => {
    const amounts = calculateAmounts([lineOf(amount)], noFees);

    expect(amounts.vatInCents).toBe(vat);
    expect(Number.isInteger(amounts.vatInCents)).toBe(true);
    expect(amounts.totalInCents).toBe(amount + vat);
  });

  it('computes the VAT once over the sum of every line and quantity', () => {
    // 3 x 33 + 2 x 50 = 199 -> 37.81; line by line it would round to 38.
    const amounts = calculateAmounts([lineOf(33, 3), lineOf(50, 2)], fees);

    expect(amounts).toEqual({
      amountInCents: 199,
      vatInCents: 38,
      baseFeeInCents: 250_000,
      deliveryFeeInCents: 800_000,
      totalInCents: 1_050_237,
    });
  });

  it('charges no VAT on an order without products', () => {
    expect(calculateAmounts([], fees)).toMatchObject({
      amountInCents: 0,
      vatInCents: 0,
      totalInCents: 1_050_000,
    });
  });

  it('charges the fees once, no matter how many products are bought', () => {
    const lines = [
      anItem(),
      anItem({
        productId: 'product-2',
        unitPriceInCents: 500_000,
        quantity: 3,
      }),
    ];

    expect(calculateAmounts(lines, fees)).toMatchObject({
      amountInCents: 21_500_000,
      vatInCents: 4_085_000,
      totalInCents: 26_635_000,
    });
  });
});

describe('order items', () => {
  const line = (productId: string) => ({ productId, quantity: 1 });

  it('accepts a list of different products', () => {
    const items = [line('a'), line('b')];
    expect(validateRequestedItems(items)).toEqual({ ok: true, value: items });
  });

  it('rejects an empty order', () => {
    expect(validateRequestedItems([])).toMatchObject({
      ok: false,
      error: { kind: 'VALIDATION' },
    });
  });

  it('rejects more lines than the order limit', () => {
    const items = Array.from({ length: MAX_LINES_PER_ORDER + 1 }, (_, index) =>
      line(`product-${index}`),
    );
    expect(validateRequestedItems(items)).toMatchObject({
      ok: false,
      error: { kind: 'VALIDATION' },
    });
  });

  it('rejects the same product twice', () => {
    expect(validateRequestedItems([line('a'), line('a')])).toMatchObject({
      ok: false,
      error: { kind: 'VALIDATION' },
    });
  });

  it('copies the name and the price of the product into the line', () => {
    expect(buildOrderItem(aProduct(), 2)).toEqual({
      ok: true,
      value: anItem(),
    });
  });

  it('does not build a line without stock', () => {
    expect(buildOrderItem(aProduct({ stock: 1 }), 2)).toMatchObject({
      ok: false,
      error: { kind: 'INSUFFICIENT_STOCK' },
    });
  });
});

describe('small domain rules', () => {
  it('normalizes emails', () => {
    expect(normalizeEmail('  Ada@Example.COM ')).toBe('ada@example.com');
  });

  it('computes the total pages of a page', () => {
    expect(buildPage(['a', 'b'], 5, 1, 2)).toEqual({
      items: ['a', 'b'],
      page: 1,
      limit: 2,
      totalItems: 5,
      totalPages: 3,
    });
  });

  it('treats every status except PENDING as final', () => {
    expect(isFinal('PENDING')).toBe(false);
    expect(isFinal('APPROVED')).toBe(true);
    expect(isFinal('DECLINED')).toBe(true);
  });

  it('only lets open deliveries change their address', () => {
    expect(canChangeAddress(aDelivery({ status: 'PENDING' }))).toBe(true);
    expect(canChangeAddress(aDelivery({ status: 'ASSIGNED' }))).toBe(true);
    expect(canChangeAddress(aDelivery({ status: 'CANCELLED' }))).toBe(false);
    expect(canChangeAddress(aDelivery({ status: 'BACKORDERED' }))).toBe(false);
  });
});
