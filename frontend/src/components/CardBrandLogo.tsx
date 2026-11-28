import type { CardBrand } from '../types'

const LABELS: Record<string, string> = {
  VISA: 'Visa',
  MASTERCARD: 'Mastercard',
  AMEX: 'American Express',
}

/** Small inline SVG marks: no network request, they render instantly. */
export function CardBrandLogo({ brand }: { brand: CardBrand | string }) {
  const label = LABELS[brand]
  if (!label) {
    return <span className="card-logo card-logo--empty" aria-hidden="true" />
  }
  return (
    <svg className="card-logo" viewBox="0 0 48 30" role="img" aria-label={label}>
      {brand === 'VISA' && (
        <>
          <rect width="48" height="30" rx="4" fill="#1a1f71" />
          <text x="24" y="20" textAnchor="middle" fontSize="13" fontWeight="700" fontStyle="italic" fill="#fff">
            VISA
          </text>
        </>
      )}
      {brand === 'MASTERCARD' && (
        <>
          <rect width="48" height="30" rx="4" fill="#16161d" />
          <circle cx="19" cy="15" r="9" fill="#eb001b" />
          <circle cx="29" cy="15" r="9" fill="#f79e1b" fillOpacity="0.9" />
        </>
      )}
      {brand === 'AMEX' && (
        <>
          <rect width="48" height="30" rx="4" fill="#2e77bb" />
          <text x="24" y="19" textAnchor="middle" fontSize="9" fontWeight="700" fill="#fff">
            AMEX
          </text>
        </>
      )}
    </svg>
  )
}
