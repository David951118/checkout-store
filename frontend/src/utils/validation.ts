import type { CardInput, Customer, DeliveryAddress } from '../types'
import { cvcLength, detectBrand, isValidCardNumber, isValidExpiry } from './card'

export type FormErrors = Partial<
  Record<keyof CardInput | keyof Customer | keyof DeliveryAddress | 'terms', string>
>

export interface CheckoutFormValues {
  card: CardInput
  customer: Customer
  delivery: DeliveryAddress
  termsAccepted: boolean
}

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
const PHONE = /^\+?\d{7,15}$/
const POSTAL_CODE = /^[A-Za-z0-9 -]{3,10}$/

const between = (value: string, min: number, max: number): boolean => {
  const length = value.trim().length
  return length >= min && length <= max
}

/** Mirrors the rules of the API so the user gets the feedback before paying. */
export const validateCheckoutForm = (
  { card, customer, delivery, termsAccepted }: CheckoutFormValues,
  today: Date = new Date(),
): FormErrors => {
  const errors: FormErrors = {}
  const brand = detectBrand(card.number)

  if (!isValidCardNumber(card.number)) errors.number = 'Enter a valid card number'
  if (!between(card.holder, 5, 60)) errors.holder = 'Enter the name printed on the card'
  if (!isValidExpiry(card.expiry, today)) errors.expiry = 'Enter a valid expiry date (MM/YY)'
  if (!new RegExp(`^\\d{${cvcLength(brand)}}$`).test(card.cvc)) {
    errors.cvc = `Enter the ${cvcLength(brand)}-digit security code`
  }

  if (!between(customer.fullName, 3, 120)) errors.fullName = 'Enter your full name'
  if (!EMAIL.test(customer.email.trim())) errors.email = 'Enter a valid email'
  if (!PHONE.test(customer.phone.trim())) errors.phone = 'Enter a phone with 7 to 15 digits'

  if (!between(delivery.address, 5, 200)) errors.address = 'Enter the delivery address'
  if (!between(delivery.city, 2, 80)) errors.city = 'Enter the city'
  if (!between(delivery.region, 2, 80)) errors.region = 'Enter the state or department'
  if (delivery.postalCode.trim() && !POSTAL_CODE.test(delivery.postalCode.trim())) {
    errors.postalCode = 'Enter a valid postal code'
  }

  if (!termsAccepted) errors.terms = 'You need to accept the terms to continue'
  return errors
}
