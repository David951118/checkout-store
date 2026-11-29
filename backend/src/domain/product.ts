import { AppError, appError } from './errors';
import { Result, err, ok } from '../shared/result';

export interface Product {
  id: string;
  name: string;
  description: string;
  category: string;
  priceInCents: number;
  currency: string;
  stock: number;
  imageUrl: string;
}

export const MAX_UNITS_PER_ORDER = 10;

export const ensureStock = (
  product: Product,
  quantity: number,
): Result<Product, AppError> => {
  if (!Number.isInteger(quantity) || quantity < 1) {
    return err(appError('VALIDATION', 'Quantity must be a positive integer'));
  }
  if (quantity > MAX_UNITS_PER_ORDER) {
    return err(
      appError(
        'VALIDATION',
        `A single order is limited to ${MAX_UNITS_PER_ORDER} units`,
      ),
    );
  }
  if (product.stock < quantity) {
    return err(
      appError(
        'INSUFFICIENT_STOCK',
        `Only ${product.stock} unit(s) of "${product.name}" left in stock`,
      ),
    );
  }
  return ok(product);
};
