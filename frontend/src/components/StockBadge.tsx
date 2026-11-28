const LOW_STOCK = 5

/** Units available, with a tone: plenty, running low or sold out. */
export function StockBadge({ stock }: { stock: number }) {
  if (stock === 0) return <span className="badge badge--out">Sold out</span>
  if (stock <= LOW_STOCK) return <span className="badge badge--low">Only {stock} left</span>
  return <span className="badge badge--ok">{stock} in stock</span>
}
