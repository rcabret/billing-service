import type { ColumnType, Generated } from 'kysely';
import type { Address, LedgerEntryType, PurchaseStatus } from '../domain/entities.js';

/**
 * Kysely table types. Must mirror db/migrations/*.sql exactly.
 * BIGINT columns are typed `number`: db/client.ts registers a pg type parser for them.
 */
type Timestamp = ColumnType<Date, Date | undefined, Date>;

export interface CreditAccountsTable {
  customer_id: string;
  balance_cents: number;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface CreditLedgerEntriesTable {
  id: string;
  customer_id: string;
  type: LedgerEntryType;
  amount_cents: number;
  balance_after_cents: number;
  reason: string;
  initiated_by: string;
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
  status: PurchaseStatus;
  /** JSONB: pg parses it on read and serializes it on write. */
  shipping_address: Address;
  shipment_id: string | null;
  idempotency_key: string;
  initiated_by: string;
  created_at: Timestamp;
  updated_at: Timestamp;
}

export interface PurchaseEventsTable {
  id: string;
  purchase_id: string;
  from_status: PurchaseStatus | null;
  to_status: PurchaseStatus;
  detail: Record<string, unknown> | null;
  created_at: Timestamp;
}

export interface RefundsTable {
  id: string;
  purchase_id: string;
  amount_cents: number;
  reason: string;
  initiated_by: string;
  idempotency_key: string;
  created_at: Timestamp;
}

export interface Database {
  credit_accounts: CreditAccountsTable;
  credit_ledger_entries: CreditLedgerEntriesTable;
  purchases: PurchasesTable;
  purchase_events: PurchaseEventsTable;
  refunds: RefundsTable;
}
