const formatters = new Map<string, Intl.NumberFormat>()

/** 34990000 cents of COP -> "$ 349.900". */
export const formatMoney = (amountInCents: number, currency = 'COP'): string => {
  let formatter = formatters.get(currency)
  if (!formatter) {
    formatter = new Intl.NumberFormat('es-CO', {
      style: 'currency',
      currency,
      maximumFractionDigits: 0,
    })
    formatters.set(currency, formatter)
  }
  return formatter.format(amountInCents / 100)
}
