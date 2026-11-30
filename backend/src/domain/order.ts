import { AppError, appError } from './errors';
import { Product, ensureStock } from './product';
import { Result, err, ok } from '../shared/result';

/** What the customer asks for: a product and how many units of it. */
export interface RequestedItem {
  productId: string;
  quantity: number;
}

/**
 * A line of an order. The name and the unit price are copied from the product
 * when the order is created, so later price changes never alter past orders.
 */
export interface OrderItem extends RequestedItem {
  productName: string;
  unitPriceInCents: number;
}

export const MAX_LINES_PER_ORDER = 10;

/** An order has between 1 and 10 lines and each product appears only once. */
export const validateRequestedItems = (
  items: RequestedItem[],
): Result<RequestedItem[], AppError> => {
  if (items.length === 0) {
    return err(appError('VALIDATION', 'An order needs at least one product'));
  }
  if (items.length > MAX_LINES_PER_ORDER) {
    return err(
      appError(
        'VALIDATION',
        `An order is limited to ${MAX_LINES_PER_ORDER} different products`,
      ),
    );
  }
  const unique = new Set(items.map((item) => item.productId));
  if (unique.size !== items.length) {
    return err(
      appError('VALIDATION', 'A product can only appear once in an order'),
    );
  }
  return ok(items);
};

export const buildOrderItem = (
  product: Product,
  quantity: number,
): Result<OrderItem, AppError> => {
  const stock = ensureStock(product, quantity);
  return stock.ok
    ? ok({
        productId: product.id,
        productName: product.name,
        unitPriceInCents: product.priceInCents,
        quantity,
      })
    : stock;
};
