import { Inject, Injectable } from '@nestjs/common';
import { AppError, appError } from '../../domain/errors';
import { Page, ProductQuery } from '../../domain/pagination';
import { OrderAmounts, calculateAmounts } from '../../domain/pricing';
import type { CheckoutFees } from '../../domain/pricing';
import { Product, ensureStock } from '../../domain/product';
import { Railway, Result, err, ok } from '../../shared/result';
import type { ProductRepository } from '../ports/repositories';
import { CHECKOUT_FEES, PRODUCT_REPOSITORY } from '../ports/tokens';

export interface ProductCatalog extends Page<Product> {
  categories: string[];
}

export interface Quote extends OrderAmounts {
  productId: string;
  quantity: number;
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

  execute(
    productId: string,
    quantity: number,
  ): Promise<Result<Quote, AppError>> {
    return Railway.from(findProduct(this.products, productId))
      .andThen((product) => ensureStock(product, quantity))
      .map((product) => ({
        productId,
        quantity,
        currency: product.currency,
        ...calculateAmounts(product.priceInCents, quantity, this.fees),
      }))
      .toResult();
  }
}
