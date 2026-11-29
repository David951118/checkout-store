import { useEffect, useState } from 'react'
import { Icon } from '../components/Icon'
import { ProductCard } from '../components/ProductCard'
import { useAppDispatch, useAppSelector } from '../store'
import { productAdded } from '../store/cartSlice'
import { filtersChanged, loadProducts, pageChanged } from '../store/catalogSlice'
import { checkoutStarted } from '../store/checkoutSlice'
import type { Product, SortOption } from '../types'
import { Hero } from './Hero'
import { ProductDetail } from './ProductDetail'

const SEARCH_DEBOUNCE_MS = 300
/** Cards visible without scrolling on most screens. */
const ABOVE_THE_FOLD = 2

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
  const [openProductId, setOpenProductId] = useState<string | null>(null)
  const [announcement, setAnnouncement] = useState('')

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
  // Read from the catalog so the detail always shows the current stock.
  const openProduct = products.find((product) => product.id === openProductId)

  const addToCart = (product: Product, quantity: number) => {
    dispatch(productAdded({ product, quantity }))
    setAnnouncement(`${quantity} × ${product.name} added to your cart`)
    setOpenProductId(null)
  }

  const buyNow = (product: Product, quantity: number) => {
    setOpenProductId(null)
    dispatch(checkoutStarted({ lines: [{ product, quantity }], source: 'product' }))
  }

  return (
    <main>
      <Hero />

      <section className="catalog" id="catalog" aria-labelledby="catalog-title">
        <div className="catalog__heading">
          <h2 id="catalog-title">All gear</h2>
          {catalog && (
            <p className="catalog__count">
              {catalog.totalItems} {catalog.totalItems === 1 ? 'product' : 'products'}
            </p>
          )}
        </div>

        <form className="filters" role="search" onSubmit={(event) => event.preventDefault()}>
          <label className="search">
            <Icon name="search" size={18} />
            <input
              type="search"
              placeholder="Search products"
              aria-label="Search products"
              maxLength={80}
              value={search}
              onChange={(event) => setSearch(event.target.value)}
            />
          </label>

          <div className="chips" role="group" aria-label="Category">
            {['', ...(catalog?.categories ?? [])].map((category) => (
              <button
                key={category}
                type="button"
                className="chip"
                aria-pressed={filters.category === category}
                onClick={() => dispatch(filtersChanged({ category }))}
              >
                {category || 'All'}
              </button>
            ))}
          </div>

          <div className="filters__row">
            <select
              aria-label="Sort by"
              value={filters.sort}
              onChange={(event) =>
                dispatch(filtersChanged({ sort: event.target.value as SortOption }))
              }
            >
              {Object.entries(SORT_LABELS).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
            <label className="toggle">
              <input
                type="checkbox"
                checked={filters.inStock}
                onChange={(event) => dispatch(filtersChanged({ inStock: event.target.checked }))}
              />
              In stock only
            </label>
          </div>
        </form>

        {status === 'failed' && (
          <div className="notice notice--error" role="alert">
            <p>{error}</p>
            <button
              type="button"
              className="button button--outline"
              onClick={() => void dispatch(loadProducts())}
            >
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
          {products.map((product, index) => (
            <ProductCard
              key={product.id}
              product={product}
              eager={index < ABOVE_THE_FOLD}
              onOpen={(selected) => setOpenProductId(selected.id)}
              onAdd={addToCart}
              onBuy={buyNow}
            />
          ))}
        </div>

        {totalPages > 1 && (
          <nav className="pagination" aria-label="Pages">
            <button
              type="button"
              className="button button--outline"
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
              className="button button--outline"
              disabled={filters.page >= totalPages}
              onClick={() => dispatch(pageChanged(filters.page + 1))}
            >
              Next
            </button>
          </nav>
        )}
      </section>

      <p className="visually-hidden" role="status">
        {announcement}
      </p>

      {openProduct && (
        <ProductDetail
          product={openProduct}
          onClose={() => setOpenProductId(null)}
          onAdd={addToCart}
          onBuy={buyNow}
        />
      )}
    </main>
  )
}
