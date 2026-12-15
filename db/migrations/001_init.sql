-- Billing data model. Money is always stored as integer cents (BIGINT), never floats.
-- Ledger tables are append-only: rows are never UPDATEd or DELETEd.

-- One row per customer; a cached projection of SUM(credit_ledger_entries.amount_cents).
-- Locked with SELECT ... FOR UPDATE inside every transaction that moves money.
CREATE TABLE credit_accounts (
  customer_id     UUID PRIMARY KEY,
  balance_cents   BIGINT      NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
  version         BIGINT      NOT NULL DEFAULT 0,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Purchases snapshot the product and address at purchase time, because
-- upstream customers/products change outside our control.
CREATE TABLE purchases (
  id                       UUID PRIMARY KEY,
  customer_id              UUID        NOT NULL REFERENCES credit_accounts (customer_id),
  product_id               UUID        NOT NULL,
  product_sku              TEXT        NOT NULL,
  product_name             TEXT        NOT NULL,
  unit_price_cents         BIGINT      NOT NULL CHECK (unit_price_cents >= 0),
  quantity                 INTEGER     NOT NULL CHECK (quantity > 0),
  total_cents              BIGINT      NOT NULL CHECK (total_cents >= 0),
  refunded_cents           BIGINT      NOT NULL DEFAULT 0 CHECK (refunded_cents >= 0),
  status                   TEXT        NOT NULL,  -- see PurchaseStatus in src/domain/entities.ts
  shipping_address         JSONB       NOT NULL,
  product_snapshot         JSONB       NOT NULL,  -- full upstream product payload at purchase time
  customer_snapshot        JSONB       NOT NULL,  -- full upstream customer payload at purchase time
  shipment_id              TEXT,
  idempotency_key          TEXT        NOT NULL UNIQUE,
  created_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK (refunded_cents <= total_cents)
);
CREATE INDEX purchases_customer_created_idx ON purchases (customer_id, created_at DESC);

CREATE TABLE refunds (
  id               UUID PRIMARY KEY,
  purchase_id      UUID        NOT NULL REFERENCES purchases (id),
  amount_cents     BIGINT      NOT NULL CHECK (amount_cents > 0),
  reason           TEXT        NOT NULL,
  actor            TEXT        NOT NULL,
  idempotency_key  TEXT        NOT NULL UNIQUE,
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX refunds_purchase_idx ON refunds (purchase_id);

-- Append-only audit log of every balance change: who, when, why, and what caused it.
CREATE TABLE credit_ledger_entries (
  id                    UUID PRIMARY KEY,
  customer_id           UUID        NOT NULL REFERENCES credit_accounts (customer_id),
  type                  TEXT        NOT NULL,  -- see LedgerEntryType
  amount_cents          BIGINT      NOT NULL CHECK (amount_cents <> 0), -- signed: + credit, - debit
  balance_after_cents   BIGINT      NOT NULL,
  reason                TEXT        NOT NULL,
  actor                 TEXT        NOT NULL,
  purchase_id           UUID REFERENCES purchases (id),
  refund_id             UUID REFERENCES refunds (id),
  idempotency_key       TEXT        NOT NULL UNIQUE,
  created_at            TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX credit_ledger_customer_created_idx ON credit_ledger_entries (customer_id, created_at DESC);

-- Append-only history of purchase status transitions.
CREATE TABLE purchase_events (
  id           UUID PRIMARY KEY,
  purchase_id  UUID        NOT NULL REFERENCES purchases (id),
  from_status  TEXT,
  to_status    TEXT        NOT NULL,
  detail       JSONB,
  created_at   TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX purchase_events_purchase_idx ON purchase_events (purchase_id, created_at);

-- Transactional outbox for CreateShipment: written in the same tx as the debit,
-- drained by the shipment worker with retries.
CREATE TABLE shipment_jobs (
  id               UUID PRIMARY KEY,
  purchase_id      UUID        NOT NULL UNIQUE REFERENCES purchases (id),
  status           TEXT        NOT NULL,  -- see ShipmentJobStatus
  attempts         INTEGER     NOT NULL DEFAULT 0,
  last_error       TEXT,
  next_attempt_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at       TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX shipment_jobs_due_idx ON shipment_jobs (status, next_attempt_at);
