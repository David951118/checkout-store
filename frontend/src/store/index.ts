import { combineReducers, configureStore } from '@reduxjs/toolkit'
import { useDispatch, useSelector } from 'react-redux'
import { cartReducer } from './cartSlice'
import { catalogReducer } from './catalogSlice'
import { checkoutReducer } from './checkoutSlice'
import { loadState, saveState, type RootSnapshot } from './persistence'

const rootReducer = combineReducers({
  catalog: catalogReducer,
  cart: cartReducer,
  checkout: checkoutReducer,
})

/** Single source of truth (Flux): views dispatch actions, reducers own the state. */
export const createAppStore = (preloadedState?: RootSnapshot) =>
  configureStore({ reducer: rootReducer, preloadedState })

/** Store of the running app: restored from, and mirrored to, localStorage. */
export const createPersistedStore = (storage: Storage = localStorage) => {
  const store = createAppStore(loadState(storage))

  // A refresh cuts the requests in flight, and they fail while the page is
  // going away. Those failures must not be saved: what was on screen before
  // leaving (for example a payment in progress) is what has to be resumed.
  let leaving = false
  window.addEventListener('beforeunload', () => (leaving = true))
  window.addEventListener('pagehide', () => (leaving = true))
  window.addEventListener('pageshow', () => (leaving = false))

  store.subscribe(() => {
    if (!leaving) saveState(store.getState(), storage)
  })
  return store
}

export type AppStore = ReturnType<typeof createAppStore>
export type RootState = ReturnType<typeof rootReducer>
export type AppDispatch = AppStore['dispatch']

export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()
