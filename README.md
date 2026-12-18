# Billing service

A small e-commerce billing server in TypeScript: customer credit balances, purchases with
shipment, and full or partial refunds. Customers, products and shipments are owned by other
teams and mocked here.

> Status: boilerplate only. Every function throws `NotImplementedError`.

## Run

Only Docker is needed to run the service (Postgres + app, migrations applied on start):

```bash
docker compose up --build   # http://localhost:3000
```

Local development and tests (Node 20+):

```bash
cp .env.example .env
npm install
npm run db:up && npm run db:migrate
npm run dev          # http://localhost:3000
npm test             # unit
npm run test:e2e     # needs the docker Postgres
```

## Stack

Node 20, TypeScript (strict, no `any`), Express 5, Postgres 16 (docker compose), Kysely for
type-safe SQL, zod for request validation, Vitest.

## Layout

```
db/migrations/        SQL schema (the source of truth for the data model)
src/
  domain/             entities, money (integer cents), errors, purchase state machine
  db/                 Kysely client, table types, transaction helper, migrator
  integrations/       upstream API contracts, client interfaces, mocks
  modules/
    credits/          grant, deduct, balance, ledger
    purchases/        purchase flow, listing, status history
    refunds/          full / partial refunds
  http/               shared HTTP types, error handler, initiatedBy
  app.ts              composition root
test/unit, test/e2e
```

Each module is `contracts` (request/response interfaces + zod) -> `routes` -> `service`
(business rules, transactions) -> `repository` (SQL only). Routes map entities to the
response interfaces.

## API

| Method | Path                                        | Notes                                        |
| ------ | ------------------------------------------- | -------------------------------------------- |
| POST   | `/customers/:customerId/credits/grants`     | Idempotency-Key                              |
| POST   | `/customers/:customerId/credits/deductions` | Idempotency-Key                              |
| GET    | `/customers/:customerId/credits/balance`    |                                              |
| GET    | `/customers/:customerId/credits/ledger`     | audit history                                |
| POST   | `/purchases`                                | Idempotency-Key                              |
| GET    | `/purchases/:purchaseId`                    |                                              |
| GET    | `/purchases/:purchaseId/events`             | status history                               |
| GET    | `/customers/:customerId/purchases`          | newest first, `?limit=` (default 50)         |
| POST   | `/purchases/:purchaseId/refunds`            | Idempotency-Key; omit amount for full refund |
| GET    | `/purchases/:purchaseId/refunds`            |                                              |

## Key design decisions

1. **Money is integer cents.** Upstream prices are USD floats; they are converted once at the edge.
2. **Append-only ledger.** Every balance change is a `credit_ledger_entries` row with type,
   signed amount, balance after, reason, who initiated it, and the purchase/refund that caused it.
   `credit_accounts.balance_cents` is a cached projection updated in the same transaction and
   guarded by `CHECK (balance_cents >= 0)`.
3. **Concurrency.** Money moves inside one transaction that locks the customer's
   `credit_accounts` row (`SELECT ... FOR UPDATE`), so concurrent purchases can't overdraw.
4. **Idempotency.** All mutating endpoints take an `Idempotency-Key`, stored with a unique
   constraint, so client retries never double-charge or double-refund.
5. **Snapshots.** A purchase stores the price, SKU, name and shipping address as they were at
   purchase time, because upstream records change.
6. **CreateShipment failure.** The debit and the purchase (`PENDING_SHIPMENT`) are committed
   first in one transaction. CreateShipment is then called once, outside any transaction. On
   success the purchase becomes `SHIPPED`; on failure it becomes `SHIPMENT_FAILED` and is
   refunded in full automatically. The debit, the failure and the refund all stay on record.
7. **Status history.** `purchase_events` records every purchase status change.

## Trade-offs and what I'd do in production

- **No shipment retries / crash gap.** CreateShipment is attempted once, inline. If the server
  crashes after the debit commits but before CreateShipment returns, the purchase stays
  `PENDING_SHIPMENT` with the customer charged. In production: write a `shipment_jobs` row in
  the same transaction as the debit (transactional outbox) and let a worker retry with backoff,
  refunding automatically once retries are exhausted.
- **Upstream APIs are mocked** (customers, products, shipments), as the assignment allows.
- **Lists return only the newest `limit` rows** (max 100), with no way to page further. In
  production: keyset pagination on `(created_at, id)` with an opaque cursor in the response.
- **Any CreateShipment error counts as "not shipped"** and triggers the auto-refund, including
  a timeout where the shipment may in fact have been created. In production: pass an
  idempotency key to the Shipments API and check the shipment's status before refunding.
- **Concurrent requests with the same new Idempotency-Key** can both pass the "already used?"
  check; the unique constraint then rejects the second one. It currently surfaces as an
  error, not as the original response. In production: catch the unique violation and return
  the stored result (or map it to a 409).
- TODO: fill in as you go (auth, CreateShipment has no idempotency key so a timeout retry can
  double-ship, multi-currency, reconciliation job ledger vs balance, observability, etc.).
