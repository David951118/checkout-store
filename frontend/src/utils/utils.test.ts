import {
  cvcLength,
  detectBrand,
  formatCardNumber,
  formatExpiry,
  isValidCardNumber,
  isValidExpiry,
  parseExpiry,
  passesLuhn,
} from './card'
import { formatMoney } from './money'
import { validateCheckoutForm, type CheckoutFormValues } from './validation'

describe('card brand detection', () => {
  it.each([
    ['4242 4242 4242 4242', 'VISA'],
    ['5555 5555 5555 4444', 'MASTERCARD'],
    ['2223 0000 4841 0010', 'MASTERCARD'],
    ['3782 822463 10005', 'AMEX'],
    ['6011 1111 1111 1117', 'UNKNOWN'],
    ['', 'UNKNOWN'],
    ['22', 'UNKNOWN'],
  ])('detects %s as %s', (number, brand) => {
    expect(detectBrand(number)).toBe(brand)
  })

  it('knows the security code length of each brand', () => {
    expect(cvcLength('AMEX')).toBe(4)
    expect(cvcLength('VISA')).toBe(3)
  })
})

describe('card number validation', () => {
  it.each(['4242424242424242', '5555 5555 5555 4444', '378282246310005'])(
    'accepts the test card %s',
    (number) => {
      expect(isValidCardNumber(number)).toBe(true)
    },
  )

  it.each([
    ['a typo that breaks the checksum', '4242424242424241'],
    ['a number that is too short', '4242'],
    ['a wrong length for the brand', '42424242424242'],
    ['an empty value', ''],
  ])('rejects %s', (_name, number) => {
    expect(isValidCardNumber(number)).toBe(false)
  })

  it('checks the Luhn checksum', () => {
    expect(passesLuhn('4111111111111111')).toBe(true)
    expect(passesLuhn('4111111111111112')).toBe(false)
  })
})

describe('card formatting', () => {
  it('groups the digits in blocks of four', () => {
    expect(formatCardNumber('4242424242424242')).toBe('4242 4242 4242 4242')
    expect(formatCardNumber('4242-42ab42')).toBe('4242 4242')
  })

  it('groups American Express as 4-6-5', () => {
    expect(formatCardNumber('378282246310005')).toBe('3782 822463 10005')
    expect(formatCardNumber('3782')).toBe('3782')
  })

  it('limits the number to 19 digits', () => {
    expect(formatCardNumber('4'.repeat(25))).toHaveLength(19 + 4)
  })

  it('inserts the slash of the expiry date', () => {
    expect(formatExpiry('1')).toBe('1')
    expect(formatExpiry('12')).toBe('12')
    expect(formatExpiry('1230')).toBe('12/30')
    expect(formatExpiry('12/309')).toBe('12/30')
  })
})

describe('expiry date', () => {
  const today = new Date(2026, 10, 28) // November 2026

  it('parses MM/YY', () => {
    expect(parseExpiry('08/30')).toEqual({ month: '08', year: '30' })
    expect(parseExpiry('8/30')).toBeNull()
  })

  it.each(['11/26', '12/26', '01/27'])('accepts %s', (expiry) => {
    expect(isValidExpiry(expiry, today)).toBe(true)
  })

  it.each(['10/26', '12/25', '13/30', '00/30', '1230', ''])('rejects %p', (expiry) => {
    expect(isValidExpiry(expiry, today)).toBe(false)
  })
})

describe('formatMoney', () => {
  it('formats cents of COP without decimals', () => {
    expect(formatMoney(34_990_000).replace(/\s/g, ' ')).toBe('$ 349.900')
    // Second call reuses the cached formatter.
    expect(formatMoney(250_000)).toContain('2.500')
  })

  it('supports other currencies', () => {
    expect(formatMoney(1_000, 'USD')).toContain('10')
  })
})

describe('validateCheckoutForm', () => {
  const today = new Date(2026, 10, 28)
  const valid: CheckoutFormValues = {
    card: { number: '4242 4242 4242 4242', holder: 'Ada Lovelace', expiry: '08/30', cvc: '123' },
    customer: { fullName: 'Ada Lovelace', email: 'ada@example.com', phone: '+573001112233' },
    delivery: { address: 'Calle 100 # 15-20', city: 'Bogotá', region: 'Cundinamarca', postalCode: '' },
    termsAccepted: true,
  }

  it('accepts a complete form', () => {
    expect(validateCheckoutForm(valid, today)).toEqual({})
    expect(
      validateCheckoutForm({ ...valid, delivery: { ...valid.delivery, postalCode: '110111' } }, today),
    ).toEqual({})
  })

  it('reports every invalid field', () => {
    const errors = validateCheckoutForm(
      {
        card: { number: '1234', holder: 'A', expiry: '01/20', cvc: '12' },
        customer: { fullName: 'A', email: 'nope', phone: '123' },
        delivery: { address: 'x', city: '', region: '', postalCode: '!' },
        termsAccepted: false,
      },
      today,
    )

    expect(Object.keys(errors).sort()).toEqual(
      [
        'address', 'city', 'cvc', 'email', 'expiry', 'fullName',
        'holder', 'number', 'phone', 'postalCode', 'region', 'terms',
      ].sort(),
    )
  })

  it('asks for a 4-digit security code on American Express', () => {
    const errors = validateCheckoutForm(
      { ...valid, card: { ...valid.card, number: '378282246310005', cvc: '123' } },
      today,
    )

    expect(errors).toEqual({ cvc: 'Enter the 4-digit security code' })
  })
})
