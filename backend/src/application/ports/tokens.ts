/** Dependency injection tokens for the driven ports. */
export const PRODUCT_REPOSITORY = Symbol('ProductRepository');
export const CUSTOMER_REPOSITORY = Symbol('CustomerRepository');
export const TRANSACTION_REPOSITORY = Symbol('TransactionRepository');
export const DELIVERY_REPOSITORY = Symbol('DeliveryRepository');
export const UNIT_OF_WORK = Symbol('UnitOfWork');
export const PAYMENT_GATEWAY = Symbol('PaymentGateway');
export const CHECKOUT_FEES = Symbol('CheckoutFees');
export const PAYMENT_POLLING = Symbol('PaymentPolling');
