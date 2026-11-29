import { AppError, appError } from '../domain/errors';
import {
  OrderItem,
  RequestedItem,
  buildOrderItem,
  validateRequestedItems,
} from '../domain/order';
import { Result, err, ok } from '../shared/result';
import { ProductRepository } from './ports/repositories';

export interface ResolvedOrder {
  items: OrderItem[];
  currency: string;
}

/**
 * Turns what the customer asked for into order lines with the current name
 * and price of each product. Fails on the first product that does not exist
 * or does not have enough stock.
 */
export const resolveOrderItems = async (
  products: ProductRepository,
  requested: RequestedItem[],
): Promise<Result<ResolvedOrder, AppError>> => {
  const valid = validateRequestedItems(requested);
  if (!valid.ok) {
    return valid;
  }

  const items: OrderItem[] = [];
  let currency = '';
  for (const { productId, quantity } of requested) {
    const product = await products.findById(productId);
    if (!product) {
      return err(appError('NOT_FOUND', `Product ${productId} not found`));
    }
    const item = buildOrderItem(product, quantity);
    if (!item.ok) {
      return item;
    }
    if (currency && currency !== product.currency) {
      return err(
        appError('VALIDATION', 'All products must be in the same currency'),
      );
    }
    currency = product.currency;
    items.push(item.value);
  }
  return ok({ items, currency });
};
