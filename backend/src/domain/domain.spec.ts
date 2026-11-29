import { aDelivery, aProduct, fees } from '../testing/in-memory';
import { normalizeEmail } from './customer';
import { canChangeAddress } from './delivery';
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
    expect(calculateAmounts(10_000_000, 2, fees)).toEqual({
      amountInCents: 20_000_000,
      baseFeeInCents: 250_000,
      deliveryFeeInCents: 800_000,
      totalInCents: 21_050_000,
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
