import { aDelivery, aProduct, anItem, fees } from '../testing/in-memory';
import { normalizeEmail } from './customer';
import { canChangeAddress } from './delivery';
import {
  MAX_LINES_PER_ORDER,
  buildOrderItem,
  validateRequestedItems,
} from './order';
import { buildPage } from './pagination';
import { calculateAmounts } from './pricing';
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
  it('adds the base fee and the delivery fee to the products amount', () => {
    expect(calculateAmounts([anItem()], fees)).toEqual({
      amountInCents: 20_000_000,
      baseFeeInCents: 250_000,
      deliveryFeeInCents: 800_000,
      totalInCents: 21_050_000,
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
      totalInCents: 22_550_000,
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
