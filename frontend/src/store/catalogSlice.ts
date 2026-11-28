import { createAsyncThunk, createSlice, type PayloadAction } from '@reduxjs/toolkit'
import { fetchProducts } from '../api/storeApi'
import type { CatalogFilters, ProductCatalog } from '../types'

export interface CatalogState {
  filters: CatalogFilters
  catalog: ProductCatalog | null
  status: 'idle' | 'loading' | 'failed'
  error: string | null
  /** Id of the newest request; answers of older ones are ignored. */
  latestRequestId: string | null
}

export const defaultFilters: CatalogFilters = {
  page: 1,
  search: '',
  category: '',
  inStock: false,
  sort: 'name-asc',
}

export const initialCatalogState: CatalogState = {
  filters: defaultFilters,
  catalog: null,
  status: 'idle',
  error: null,
  latestRequestId: null,
}

export const loadProducts = createAsyncThunk<
  ProductCatalog,
  void,
  { state: { catalog: CatalogState } }
>('catalog/loadProducts', (_, { getState }) => fetchProducts(getState().catalog.filters))

const catalogSlice = createSlice({
  name: 'catalog',
  initialState: initialCatalogState,
  reducers: {
    /** Changing a filter goes back to the first page. */
    filtersChanged(state, action: PayloadAction<Partial<Omit<CatalogFilters, 'page'>>>) {
      state.filters = { ...state.filters, ...action.payload, page: 1 }
    },
    pageChanged(state, action: PayloadAction<number>) {
      state.filters.page = action.payload
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(loadProducts.pending, (state, action) => {
        state.status = 'loading'
        state.error = null
        state.latestRequestId = action.meta.requestId
      })
      .addCase(loadProducts.fulfilled, (state, action) => {
        if (state.latestRequestId !== action.meta.requestId) return
        state.status = 'idle'
        state.catalog = action.payload
      })
      .addCase(loadProducts.rejected, (state, action) => {
        if (state.latestRequestId !== action.meta.requestId) return
        state.status = 'failed'
        state.error = action.error.message ?? 'The products could not be loaded'
      })
  },
})

export const { filtersChanged, pageChanged } = catalogSlice.actions
export const catalogReducer = catalogSlice.reducer
