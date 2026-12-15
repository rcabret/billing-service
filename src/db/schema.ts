import type { ColumnType, Generated } from 'kysely';

/**
 * Kysely table types. Must mirror db/migrations/*.sql exactly.
 * BIGINT comes back from `pg` as string by default; configure a type parser in db/client.ts.
 */
type Timestamp = ColumnType<Date, Date | undefined, Date>;

export interface CreditAccountsTable {
  customer_id: string;
  balance_cents: number;
  version: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreditLedgerEntriesTable {
  id: string;
  customer_id: string;
  type: string;
  amount_cents: number;
  balance_after_cents: number;
  reason: string;
  actor: string;
  purchase_id: string | null;
  refund_id: string | null;
  idempotency_key: string;
  created_at: Timestamp;
}

export interface PurchasesTable {
  id: string;
  customer_id: string;
  product_id: string;
  product_sku: string;
  product_name: string;
  unit_price_cents: number;
  quantity: number;
  total_cents: number;
  refunded_cents: Generated<number>;
  status: string;
  shipping_address: unknown;
  product_snapshot: unknown;
  customer_snapshot: unknown;
  shipment_id: string | null;
  idempotency_key: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface PurchaseEventsTable {
  id: string;
  purchase_id: string;
  from_status: string | null;
  to_status: string;
  detail: unknown;
  created_at: Timestamp;
}

export interface RefundsTable {
  id: string;
  purchase_id: string;
  amount_cents: number;
  reason: string;
  actor: string;
  idempotency_key: string;
  created_at: Timestamp;
}

export interface ShipmentJobsTable {
  id: string;
  purchase_id: string;
  status: string;
  attempts: Generated<number>;
  last_error: string | null;
  next_attempt_at: Timestamp;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface Database {
  credit_accounts: CreditAccountsTable;
  credit_ledger_entries: CreditLedgerEntriesTable;
  purchases: PurchasesTable;
  purchase_events: PurchaseEventsTable;
  refunds: RefundsTable;
  shipment_jobs: ShipmentJobsTable;
}
