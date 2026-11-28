export interface Page<T> {
  items: T[];
  page: number;
  limit: number;
  totalItems: number;
  totalPages: number;
}

export const buildPage = <T>(
  items: T[],
  totalItems: number,
  page: number,
  limit: number,
): Page<T> => ({
  items,
  page,
  limit,
  totalItems,
  totalPages: Math.ceil(totalItems / limit),
});

export type ProductSortField = 'name' | 'price';
export type SortOrder = 'asc' | 'desc';

export interface ProductQuery {
  page: number;
  limit: number;
  search?: string;
  category?: string;
  minPriceInCents?: number;
  maxPriceInCents?: number;
  inStock?: boolean;
  sortBy: ProductSortField;
  order: SortOrder;
}
