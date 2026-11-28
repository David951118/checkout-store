import type { CardBrand } from '../types'

export const digitsOnly = (value: string): string => value.replace(/\D/g, '')

export const detectBrand = (cardNumber: string): CardBrand => {
  const digits = digitsOnly(cardNumber)
  if (/^4/.test(digits)) return 'VISA'
  if (/^3[47]/.test(digits)) return 'AMEX'
  const prefix2 = Number(digits.slice(0, 2))
  const prefix4 = Number(digits.slice(0, 4))
  const isMastercard =
    (prefix2 >= 51 && prefix2 <= 55) ||
    (digits.length >= 4 && prefix4 >= 2221 && prefix4 <= 2720)
  return isMastercard ? 'MASTERCARD' : 'UNKNOWN'
}

const numberLength = (brand: CardBrand): number[] =>
  brand === 'AMEX' ? [15] : brand === 'VISA' ? [13, 16, 19] : [16]

export const cvcLength = (brand: CardBrand): number => (brand === 'AMEX' ? 4 : 3)

/** Luhn checksum: catches typos in a card number. */
export const passesLuhn = (cardNumber: string): boolean => {
  const digits = digitsOnly(cardNumber)
  if (digits.length < 12) return false
  let sum = 0
  for (let index = 0; index < digits.length; index++) {
    let digit = Number(digits[digits.length - 1 - index])
    if (index % 2 === 1) {
      digit *= 2
      if (digit > 9) digit -= 9
    }
    sum += digit
  }
  return sum % 10 === 0
}

export const isValidCardNumber = (cardNumber: string): boolean => {
  const digits = digitsOnly(cardNumber)
  return numberLength(detectBrand(digits)).includes(digits.length) && passesLuhn(digits)
}

/** Groups the digits as they are printed on the card: 4-4-4-4 or 4-6-5. */
export const formatCardNumber = (value: string): string => {
  const digits = digitsOnly(value).slice(0, 19)
  if (detectBrand(digits) === 'AMEX') {
    return [digits.slice(0, 4), digits.slice(4, 10), digits.slice(10, 15)]
      .filter(Boolean)
      .join(' ')
  }
  return digits.replace(/(.{4})(?=.)/g, '$1 ')
}

export const formatExpiry = (value: string): string => {
  const digits = digitsOnly(value).slice(0, 4)
  return digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits
}

export const parseExpiry = (expiry: string): { month: string; year: string } | null => {
  const match = /^(\d{2})\/(\d{2})$/.exec(expiry)
  return match ? { month: match[1], year: match[2] } : null
}

export const isValidExpiry = (expiry: string, today: Date = new Date()): boolean => {
  const parsed = parseExpiry(expiry)
  if (!parsed) return false
  const month = Number(parsed.month)
  const year = 2000 + Number(parsed.year)
  if (month < 1 || month > 12) return false
  // A card is valid through the last day of its expiry month.
  return (
    year > today.getFullYear() ||
    (year === today.getFullYear() && month >= today.getMonth() + 1)
  )
}
