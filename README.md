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

Node 20, TypeScript (strict, no `any`), Fastify, Postgres 16 (docker compose), Kysely for
type-safe SQL, zod for request validation, Vitest.

## Layout

```
db/migrations/        SQL schema (the source of truth for the data model)
src/
  domain/             entities, money (integer cents), errors, purchase state machine
  db/                 Kysely client, table types, transaction helper, migrator
  integrations/       upstream API contracts, client interfaces, mocks, cache (bonus)
  modules/
    credits/          grant, deduct, balance, ledger
    purchases/        purchase flow, listing, status history
    refunds/          full / partial refunds
  workers/            shipment dispatcher (outbox worker)
  http/               shared HTTP types, error handler, actor
  app.ts              composition root
test/unit, test/e2e
```

Each module is `contracts` (request/response interfaces + zod) -> `routes` -> `service`
(business rules, transactions) -> `repository` (SQL only) and a `mapper` to API shapes.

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
| GET    | `/customers/:customerId/purchases`          | paginated                                    |
| POST   | `/purchases/:purchaseId/refunds`            | Idempotency-Key; omit amount for full refund |
| GET    | `/purchases/:purchaseId/refunds`            |                                              |

## Key design decisions

1. **Money is integer cents.** Upstream prices are USD floats; they are converted once at the edge.
2. **Append-only ledger.** Every balance change is a `credit_ledger_entries` row with type,
   signed amount, balance after, reason, actor, and the purchase/refund that caused it.
   `credit_accounts.balance_cents` is a cached projection updated in the same transaction and
   guarded by `CHECK (balance_cents >= 0)`.
3. **Concurrency.** Money moves inside one transaction that locks the customer's
   `credit_accounts` row (`SELECT ... FOR UPDATE`), so concurrent purchases can't overdraw.
4. **Idempotency.** All mutating endpoints take an `Idempotency-Key`, stored with a unique
   constraint, so client retries never double-charge or double-refund.
5. **Snapshots.** A purchase stores the price, SKU, name and shipping address as they were at
   purchase time, plus the raw upstream payloads, because upstream records change.
6. **CreateShipment failure.** The debit and the purchase are committed first, together with
   a `shipment_jobs` row (transactional outbox). Shipment is attempted inline, then retried
   by a worker with backoff. If it fails permanently, the purchase becomes `SHIPMENT_FAILED`
   and is refunded automatically. The customer is never charged without either a shipment or
   a refund, and we never call an external API while holding a DB transaction open.
7. **Status history.** `purchase_events` records every purchase status change.

## Trade-offs and what I'd do in production

- TODO: fill in as you go (auth, CreateShipment has no idempotency key so a timeout retry can
  double-ship, multi-currency, reconciliation job ledger vs balance, observability, etc.).
