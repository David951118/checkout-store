import { Inject, Injectable } from '@nestjs/common';
import { AppError, appError } from '../../domain/errors';
import { Page, ProductQuery } from '../../domain/pagination';
import { OrderAmounts, calculateAmounts } from '../../domain/pricing';
import type { CheckoutFees } from '../../domain/pricing';
import { OrderItem, RequestedItem } from '../../domain/order';
import { Product } from '../../domain/product';
import { Railway, Result, err, ok } from '../../shared/result';
import type { ProductRepository } from '../ports/repositories';
import { CHECKOUT_FEES, PRODUCT_REPOSITORY } from '../ports/tokens';
import { resolveOrderItems } from '../resolve-order-items';

export interface ProductCatalog extends Page<Product> {
  categories: string[];
}

export interface Quote extends OrderAmounts {
  items: OrderItem[];
  currency: string;
}

const findProduct = async (
  products: ProductRepository,
  id: string,
): Promise<Result<Product, AppError>> => {
  const product = await products.findById(id);
  return product
    ? ok(product)
    : err(appError('NOT_FOUND', `Product ${id} not found`));
};

@Injectable()
export class ListProductsUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
  ) {}

  execute(query: ProductQuery): Promise<Result<ProductCatalog, AppError>> {
    return Railway.from(this.validatePriceRange(query))
      .map(async (valid) => {
        const [page, categories] = await Promise.all([
          this.products.findPage(valid),
          this.products.listCategories(),
        ]);
        return { ...page, categories };
      })
      .toResult();
  }

  private validatePriceRange(
    query: ProductQuery,
  ): Result<ProductQuery, AppError> {
    const { minPriceInCents: min, maxPriceInCents: max } = query;
    return min !== undefined && max !== undefined && min > max
      ? err(appError('VALIDATION', 'minPrice cannot be greater than maxPrice'))
      : ok(query);
  }
}

@Injectable()
export class GetProductUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
  ) {}

  execute(id: string): Promise<Result<Product, AppError>> {
    return findProduct(this.products, id);
  }
}

@Injectable()
export class GetQuoteUseCase {
  constructor(
    @Inject(PRODUCT_REPOSITORY) private readonly products: ProductRepository,
    @Inject(CHECKOUT_FEES) private readonly fees: CheckoutFees,
  ) {}

  /** Prices a cart: what the customer would pay for these products today. */
  execute(requested: RequestedItem[]): Promise<Result<Quote, AppError>> {
    return Railway.from(resolveOrderItems(this.products, requested))
      .map(({ items, currency }) => ({
        items,
        currency,
        ...calculateAmounts(items, this.fees),
      }))
      .toResult();
  }
}
