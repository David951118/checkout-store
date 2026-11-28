import { useEffect, useState } from 'react'
import { ProductCard } from '../components/ProductCard'
import { useAppDispatch, useAppSelector } from '../store'
import { filtersChanged, loadProducts, pageChanged } from '../store/catalogSlice'
import { checkoutStarted } from '../store/checkoutSlice'
import type { SortOption } from '../types'

const SEARCH_DEBOUNCE_MS = 300

const SORT_LABELS: Record<SortOption, string> = {
  'name-asc': 'Name (A to Z)',
  'price-asc': 'Price: low to high',
  'price-desc': 'Price: high to low',
}

/** Screens 1 and 5: the products of the store with their available units. */
export function CatalogPage() {
  const dispatch = useAppDispatch()
  const { filters, catalog, status, error } = useAppSelector((state) => state.catalog)
  const [search, setSearch] = useState(filters.search)

  useEffect(() => {
    void dispatch(loadProducts())
  }, [dispatch, filters])

  useEffect(() => {
    if (search === filters.search) return
    const timer = setTimeout(() => dispatch(filtersChanged({ search })), SEARCH_DEBOUNCE_MS)
    return () => clearTimeout(timer)
  }, [dispatch, search, filters.search])

  const products = catalog?.items ?? []
  const totalPages = catalog?.totalPages ?? 0

  return (
    <main className="catalog">
      <form className="filters" role="search" onSubmit={(event) => event.preventDefault()}>
        <input
          type="search"
          className="filters__search"
          placeholder="Search products"
          aria-label="Search products"
          maxLength={80}
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
        <select
          aria-label="Category"
          value={filters.category}
          onChange={(event) => dispatch(filtersChanged({ category: event.target.value }))}
        >
          <option value="">All categories</option>
          {catalog?.categories.map((category) => (
            <option key={category} value={category}>
              {category}
            </option>
          ))}
        </select>
        <select
          aria-label="Sort by"
          value={filters.sort}
          onChange={(event) => dispatch(filtersChanged({ sort: event.target.value as SortOption }))}
        >
          {Object.entries(SORT_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
        <label className="filters__toggle">
          <input
            type="checkbox"
            checked={filters.inStock}
            onChange={(event) => dispatch(filtersChanged({ inStock: event.target.checked }))}
          />
          In stock only
        </label>
      </form>

      {status === 'failed' && (
        <div className="notice notice--error" role="alert">
          <p>{error}</p>
          <button type="button" className="button" onClick={() => void dispatch(loadProducts())}>
            Try again
          </button>
        </div>
      )}

      {status === 'loading' && !catalog && (
        <p className="notice" role="status">
          Loading products…
        </p>
      )}

      {catalog && products.length === 0 && status !== 'failed' && (
        <p className="notice" role="status">
          No products match your search.
        </p>
      )}

      <div className="product-grid" aria-busy={status === 'loading'}>
        {products.map((product) => (
          <ProductCard
            key={product.id}
            product={product}
            onBuy={(selected, quantity) =>
              dispatch(checkoutStarted({ product: selected, quantity }))
            }
          />
        ))}
      </div>

      {totalPages > 1 && (
        <nav className="pagination" aria-label="Pages">
          <button
            type="button"
            className="button"
            disabled={filters.page <= 1}
            onClick={() => dispatch(pageChanged(filters.page - 1))}
          >
            Previous
          </button>
          <span aria-current="page">
            Page {filters.page} of {totalPages}
          </span>
          <button
            type="button"
            className="button"
            disabled={filters.page >= totalPages}
            onClick={() => dispatch(pageChanged(filters.page + 1))}
          >
            Next
          </button>
        </nav>
      )}
    </main>
  )
}
