# Checkout Store

A small store where a customer picks a product, pays it with a credit card through an
external payment gateway (sandbox) and gets the result, while the stock is kept up to date.

| Folder      | Stack                                                                    |
| ----------- | ------------------------------------------------------------------------ |
| `backend/`  | NestJS 11 · TypeScript · PostgreSQL (TypeORM) · Hexagonal + ROP · Jest   |
| `frontend/` | React 19 · Vite · TypeScript · Redux Toolkit · plain CSS (grid/flexbox) · Jest |

## Live demo

| What        | URL            |
| ----------- | -------------- |
| App         | _pending deployment_ |
| API         | _pending deployment_ |
| Swagger UI  | _pending deployment_ (`/api/docs`, OpenAPI JSON at `/api/docs-json`) |

## The purchase flow

```
1. Product page ──▶ 2. Card + delivery (modal) ──▶ 3. Summary (backdrop)
                                                          │  "Pay"
5. Product page ◀── 4. Final status ◀─────────────────────┘
   (stock updated)
```

What happens when the customer presses **Pay**:

1. `POST /api/transactions` creates the transaction in `PENDING` (with its customer and
   delivery) and returns the transaction number.
2. `POST /api/transactions/{id}/payment` charges the tokenized card in the gateway.
3. With the gateway result, in **one database transaction**: the transaction status is
   updated, the delivery is assigned (or cancelled) and the stock is decreased.
4. The app shows the final status and goes back to the product page with the new stock.

## Architecture (backend)

Hexagonal architecture with ports and adapters. Dependencies point inwards only.

```
backend/src
├── domain/            Pure business rules: entities, pricing, stock rules, errors
├── application/
│   ├── ports/         Interfaces the core needs: repositories, unit of work, payment gateway
│   └── use-cases/     One class per use case, written as a railway (ROP)
├── infrastructure/
│   ├── http/          Driving adapter: controllers, DTO validation, Swagger
│   ├── persistence/   Driven adapter: TypeORM repositories, migrations, seed
│   ├── gateway/       Driven adapter: payment gateway REST client
│   └── config/        Environment validation
└── shared/result.ts   Result<T, E> + Railway
```

Controllers contain no business logic: they validate the input, call one use case and turn
its `Result` into an HTTP response.

### Railway Oriented Programming

Use cases never throw for business failures. Each step returns `ok(value)` or `err(error)`;
the first failure skips the rest of the chain:

```ts
execute(command) {
  return Railway.from(this.findPayableOrder(command.transactionId)) // NOT_FOUND | CONFLICT
    .andThen((order) => this.ensureStockIsStillAvailable(order))    // INSUFFICIENT_STOCK
    .andThen((order) => this.claim(order, command.card))            // CONFLICT (double pay)
    .map((order) => this.charge(order, command))
    .map((payment) => this.waitForFinalStatus(payment))
    .map((payment) => settleTransaction(this.unitOfWork, command.transactionId, payment))
    .toResult()
}
```

## Data model

```mermaid
erDiagram
  CUSTOMERS ||--o{ TRANSACTIONS : places
  PRODUCTS  ||--o{ TRANSACTIONS : "is bought in"
  TRANSACTIONS ||--|| DELIVERIES : ships
  CUSTOMERS ||--o{ DELIVERIES : receives

  PRODUCTS {
    uuid id PK
    varchar name
    text description
    varchar category
    bigint price_in_cents
    char currency
    int stock "CHECK stock >= 0"
    varchar image_url
  }
  CUSTOMERS {
    uuid id PK
    varchar full_name
    varchar email UK
    varchar phone
  }
  TRANSACTIONS {
    uuid id PK
    varchar reference UK "transaction number"
    uuid customer_id FK
    uuid product_id FK
    int quantity
    bigint amount_in_cents
    bigint base_fee_in_cents
    bigint delivery_fee_in_cents
    bigint total_in_cents
    varchar status "PENDING | APPROVED | DECLINED | VOIDED | ERROR"
    varchar status_message
    varchar gateway_transaction_id
    varchar card_brand
    char card_last_four
    timestamptz payment_started_at
  }
  DELIVERIES {
    uuid id PK
    uuid transaction_id FK,UK
    uuid customer_id FK
    varchar status "PENDING | ASSIGNED | BACKORDERED | CANCELLED"
    varchar address
    varchar city
    varchar region
    varchar postal_code
  }
```

- Money is stored as integer cents: no floating point rounding.
- The schema is created by a migration and 12 dummy products are seeded by another one
  (`backend/src/infrastructure/persistence/migrations`). Both run automatically at start-up.

## API

Base path `/api`. Full, interactive documentation in Swagger UI at `/api/docs`.

| Method | Path                           | Description                                                 |
| ------ | ------------------------------ | ----------------------------------------------------------- |
| GET    | `/products`                    | Products with stock. Pagination, search, category, price range, in-stock and sorting |
| GET    | `/products/{id}`               | One product with its current stock                          |
| GET    | `/products/{id}/quote`         | Price of an order: products amount + base fee + delivery fee |
| POST   | `/transactions`                | Creates a `PENDING` transaction with its customer and delivery |
| POST   | `/transactions/{id}/payment`   | Charges the tokenized card and settles the order            |
| GET    | `/transactions/{id}`           | Transaction status (refreshes a payment still pending)      |
| GET    | `/customers/{id}`              | Customer                                                    |
| GET    | `/deliveries/{id}`             | Delivery and its status                                     |
| PATCH  | `/deliveries/{id}`             | Changes the address while the delivery is still open        |
| GET    | `/health`                      | Liveness probe                                              |

Errors always have the same shape: `{ "statusCode": 409, "error": "INSUFFICIENT_STOCK", "message": "..." }`.

### Real-life situations covered

- **Prices are never trusted from the client**: the API computes the amounts; a body with
  any unknown field (for example `totalInCents`) is rejected.
- **No double charge**: a transaction is atomically "claimed" before calling the gateway, so
  a double click, a retry or a refresh gets `409` instead of a second charge.
- **Stock**: checked when the order is created and again right before charging; decreased
  with a conditional `UPDATE ... WHERE stock >= quantity`, so it can never go below zero.
  If the last unit is sold while a customer is paying, the delivery becomes `BACKORDERED`.
- **Slow gateway**: card payments are asynchronous; the API polls for a few seconds and, if
  there is still no answer, the transaction stays `PENDING` and is refreshed on the next `GET`.
- **Gateway down**: the order is settled as `ERROR`, the delivery is cancelled and the stock
  is untouched.

## Security

- **Card data never reaches this backend.** The browser sends the card directly to the
  gateway with the public key and receives a single-use token; the API only gets the token,
  the brand and the last four digits.
- The card number and the CVC live only in the form component: they are never written to
  Redux nor to `localStorage` (there is a test for it).
- The private key and the integrity secret exist only as backend environment variables.
  Every charge is signed with a SHA-256 integrity signature.
- OWASP-aligned hardening: `helmet` security headers, CORS restricted to known origins,
  rate limiting (stricter on the endpoints that create orders or move money), strict input
  validation with whitelisting, parameterized queries only, and no internal fields or stack
  traces in the responses.

## Frontend

- Redux Toolkit store (Flux): `catalog` (filters, products) and `checkout` (the 5-step flow).
- **Resilient to refresh**: the checkout progress is mirrored to `localStorage`. After a
  refresh the customer lands on the same screen; a payment that was in progress is resumed
  without creating or charging anything twice.
- Mobile first (designed for 375 px, iPhone SE) with CSS grid/flexbox and no CSS framework.
- Product images are tiny inline-friendly SVGs (~0.6 kB each) with reserved aspect ratio:
  they render instantly and cause no layout shift.
- VISA / Mastercard / Amex detection with logo, Luhn check, expiry and CVC validation.

## Tests

Unit tests with Jest on both sides. Run `npm run test:cov` in each folder.

**Backend — 112 tests, 7 suites**

| Statements | Branches | Functions | Lines  |
| ---------- | -------- | --------- | ------ |
| 99.81 %    | 86.52 %  | 100 %     | 99.79 % |

**Frontend — 109 tests, 4 suites**

| Statements | Branches | Functions | Lines  |
| ---------- | -------- | --------- | ------ |
| 98.82 %    | 96.63 %  | 98.36 %   | 99.51 % |

Both projects fail the test run if global coverage drops below 80 %.

## Running it locally

Requirements: Node 20+, Docker.

```bash
docker compose up -d                 # PostgreSQL on localhost:5433

cd backend
cp .env.example .env                 # fill in the payment gateway sandbox keys
npm install
npm run start:dev                    # http://localhost:3000/api  (docs at /api/docs)

cd ../frontend
cp .env.example .env                 # fill in the gateway URL and public key
npm install
npm run dev                          # http://localhost:5173
```

Sandbox test cards: `4242 4242 4242 4242` (approved) and `4111 1111 1111 1111` (declined),
with any future expiry date and any 3-digit CVC.
