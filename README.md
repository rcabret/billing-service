# Billing service

A small e-commerce billing server in TypeScript: customer credit balances, purchases with
shipment, and full or partial refunds. Customers, products and shipments are owned by other
teams and mocked here.

## Run

Needs Node 20+ and Docker. One command sets everything up and starts the API and the customer
service app:

```bash
npm run dev:all   # API on http://localhost:4710, CS app on http://localhost:4711
```

It runs `npm run setup` first (create `.env` from `.env.example`, install the API's and the
app's dependencies, start Postgres in Docker, apply migrations), so it works on a fresh clone and
is quick to rerun. Ctrl+C stops both servers.

```bash
npm test             # unit tests
npm run test:e2e     # service tests on Postgres + HTTP tests
npm run db:reset     # wipe the local database and start fresh
```

To run only the API, with no Node installed: `docker compose up --build` (Postgres + API on
:4710, migrations applied on start).

The e2e tests use their own `billing_test` database in the same Postgres container, created and
migrated on first run, so they never change the data the app shows.

The mock upstreams are seeded (`src/integrations/seed.ts`) with five customers, including
`11111111-1111-4111-8111-111111111111` (Alice) and `33333333-3333-4333-8333-333333333333` (Bob),
and products `22222222-2222-4222-8222-222222222222` ($19.99) and
`44444444-4444-4444-8444-444444444444` ($49.50). A quick walkthrough:

```bash
A=11111111-1111-4111-8111-111111111111
curl -X POST localhost:4710/customers/$A/credits/grants -H 'content-type: application/json' \
  -H "idempotency-key: $(uuidgen)" -H 'x-initiated-by: rep-1' \
  -d '{"amountCents":5000,"reason":"welcome credit"}'
curl -X POST localhost:4710/purchases -H 'content-type: application/json' \
  -H "idempotency-key: $(uuidgen)" \
  -d "{\"customerId\":\"$A\",\"productId\":\"22222222-2222-4222-8222-222222222222\",\"quantity\":1}"
curl localhost:4710/customers/$A/credits/ledger
```

To see a failed shipment, start with `MOCK_SHIPMENTS=fail npm run dev:all` (or set it in `.env`):
every purchase then comes back `REFUNDED`, and `GET /purchases/:id/events` shows
`PENDING_SHIPMENT -> SHIPMENT_FAILED -> REFUNDED`.

### Customer service app (bonus)

A small React app for CS reps in `web/` (Vite + [ClickUI](https://github.com/ClickHouse/click-ui)),
with its own `package.json`, started by `npm run dev:all`. It proxies `/api` to the API on :4710.

## Stack

Node 20, TypeScript (strict, no `any`), Express 5, Postgres 16 (docker compose), Kysely for
type-safe SQL, zod for request validation, Vitest.

## Layout

```
db/migrations/        SQL schema (the source of truth for the data model)
src/
  domain/             entities, money (integer cents), errors, purchase state machine
  db/                 Kysely client, table types, transaction helper, migrator
  integrations/       upstream API contracts, client interfaces, mocks, seed data
  modules/
    credits/          grant, deduct, balance, ledger
    customers/        read-only customer lookup (upstream)
    products/         read-only product lookup, price in cents (upstream)
    purchases/        purchase flow, listing, status history
    refunds/          full / partial refunds
  http/               shared HTTP types, error handler, initiatedBy
  app.ts              composition root
  index.ts            entry point
web/                  customer service React app (Vite + ClickUI)
tests/
  unit/               money, purchase state machine, TTL cache, caching clients
  e2e/                *.service.e2e: services on Postgres; *.e2e: the HTTP API
  support/            fixtures, service wiring, test app on a random port
```

Each module is `contracts` (request/response interfaces + zod) -> `routes` -> `service`
(business rules, transactions) -> `queries` (SQL only). Routes map entities to the
response interfaces.

## API

| Method | Path                                        | Notes                                           |
| ------ | ------------------------------------------- | ----------------------------------------------- |
| GET    | `/customers/:customerId`                    | name, email, shipping address (from upstream)   |
| GET    | `/products/:productId`                      | sku, name, `priceCents` (from upstream)         |
| POST   | `/customers/:customerId/credits/grants`     | `{ amountCents, reason }` -> 201                |
| POST   | `/customers/:customerId/credits/deductions` | `{ amountCents, reason }` -> 201                |
| GET    | `/customers/:customerId/credits/balance`    |                                                 |
| GET    | `/customers/:customerId/credits/ledger`     | audit history, newest first, `?limit=`          |
| GET    | `/customers/:customerId/credits/verify`     | audit check: does the balance match the ledger? |
| POST   | `/purchases`                                | `{ customerId, productId, quantity }` -> 201    |
| GET    | `/purchases`                                | all customers, newest first, `?limit=`          |
| GET    | `/purchases/:purchaseId`                    |                                                 |
| GET    | `/purchases/:purchaseId/events`             | status history, oldest first                    |
| GET    | `/customers/:customerId/purchases`          | newest first, `?limit=` (default 50, max 100)   |
| POST   | `/purchases/:purchaseId/refunds`            | `{ amountCents?, reason }`; omit amount = full  |
| GET    | `/purchases/:purchaseId/refunds`            | oldest first                                    |

- Every POST requires an `Idempotency-Key` header. An optional `x-initiated-by` header records who
  made the change (default `anonymous`; auth is out of scope).
- Lists return `{ "items": [...] }`. Errors return `{ "error": { "code", "message" } }` with
  400 (validation), 404, 409 (insufficient credit, refund too large, key reused) or 502 (upstream).
- A purchase whose shipment fails is still `201`, with status `REFUNDED`: it exists and is on record.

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
  check; the unique constraint then rejects the second one with a 409 instead of returning the
  original response. In production: wait for the first request and replay its stored result.
- **No auth.** `x-initiated-by` is trusted as sent. In production: derive it from the
  authenticated user (CS rep or customer) and authorize per customer.
- **Reconciliation is on demand.** `balance_cents` is a cached sum of the ledger, kept in step by
  the same transaction; `GET .../credits/verify` checks one customer. In production: a scheduled
  job that runs the same check for every account and alerts on any mismatch.
- **Caching is in memory, per process.** `src/integrations/ttl-cache.ts` is a small TTL cache
  for customer and product lookups. Purchases always read upstream fresh, so the price charged
  and the address shipped to are current. In production: Redis shared across instances, with
  invalidation events from the Customers/Products teams and the TTL as a safety net.
- **Single currency (USD cents).** Multi-currency would need a currency column on every amount
  and one balance per currency.
- **Minimal observability.** Errors are logged with `console.error`. In production: structured
  logs with request ids, metrics on purchases/refunds/shipment failures, and tracing.
