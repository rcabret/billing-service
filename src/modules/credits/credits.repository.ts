import { randomUUID } from 'node:crypto';
import { sql, type Selectable } from 'kysely';
import type { DbOrTx, Tx } from '../../db/client.js';
import type { CreditAccountsTable, CreditLedgerEntriesTable } from '../../db/schema.js';
import type { CreditAccount, CreditLedgerEntry, CustomerId } from '../../domain/entities.js';
import { cents, signedCents, type Cents, type SignedCents } from '../../domain/money.js';
import { DEFAULT_LIST_LIMIT, type ListQuery } from '../../http/common.js';

export type NewLedgerEntry = Omit<CreditLedgerEntry, 'id' | 'createdAt'>;

/** Data access only. No business rules here. */
export class CreditsRepository {
  async findAccount(db: DbOrTx, customerId: CustomerId): Promise<CreditAccount | null> {
    const row = await db
      .selectFrom('credit_accounts')
      .selectAll()
      .where('customer_id', '=', customerId)
      .executeTakeFirst();
    return row ? toAccount(row) : null;
  }

  /** SELECT ... FOR UPDATE. Creates a zero-balance account first if none exists. */
  async lockOrCreateAccount(tx: Tx, customerId: CustomerId): Promise<CreditAccount> {
    await tx
      .insertInto('credit_accounts')
      .values({ customer_id: customerId, balance_cents: 0 })
      .onConflict((oc) => oc.column('customer_id').doNothing())
      .execute();

    const row = await tx
      .selectFrom('credit_accounts')
      .selectAll()
      .where('customer_id', '=', customerId)
      .forUpdate()
      .executeTakeFirstOrThrow();
    return toAccount(row);
  }

  async updateBalance(
    tx: Tx,
    account: CreditAccount,
    newBalanceCents: Cents,
  ): Promise<CreditAccount> {
    const row = await tx
      .updateTable('credit_accounts')
      .set({ balance_cents: newBalanceCents, updated_at: sql<Date>`now()` })
      .where('customer_id', '=', account.customerId)
      .returningAll()
      .executeTakeFirstOrThrow();
    return toAccount(row);
  }

  async insertLedgerEntry(tx: Tx, entry: NewLedgerEntry): Promise<CreditLedgerEntry> {
    const row = await tx
      .insertInto('credit_ledger_entries')
      .values({
        id: randomUUID(),
        customer_id: entry.customerId,
        type: entry.type,
        amount_cents: entry.amountCents,
        balance_after_cents: entry.balanceAfterCents,
        reason: entry.reason,
        initiated_by: entry.initiatedBy,
        purchase_id: entry.purchaseId,
        refund_id: entry.refundId,
        idempotency_key: entry.idempotencyKey,
        // now() is the transaction's start time. clock_timestamp() is the time of this insert,
        // which comes after the account lock, so created_at order matches balance_after order.
        created_at: sql<Date>`clock_timestamp()`,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toLedgerEntry(row);
  }

  async findLedgerEntryByIdempotencyKey(
    db: DbOrTx,
    key: string,
  ): Promise<CreditLedgerEntry | null> {
    const row = await db
      .selectFrom('credit_ledger_entries')
      .selectAll()
      .where('idempotency_key', '=', key)
      .executeTakeFirst();
    return row ? toLedgerEntry(row) : null;
  }

  /** Newest first. */
  async listLedgerEntries(
    db: DbOrTx,
    customerId: CustomerId,
    query: ListQuery,
  ): Promise<CreditLedgerEntry[]> {
    const rows = await db
      .selectFrom('credit_ledger_entries')
      .selectAll()
      .where('customer_id', '=', customerId)
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
      .limit(query.limit ?? DEFAULT_LIST_LIMIT)
      .execute();
    return rows.map(toLedgerEntry);
  }

  /**
   * The cached balance and the sum of the customer's ledger amounts, read in ONE statement so
   * both come from the same snapshot (no false mismatch from a concurrent purchase).
   * Null if the customer has no account yet.
   */
  async findBalanceAndLedgerSum(
    db: DbOrTx,
    customerId: CustomerId,
  ): Promise<{ balanceCents: Cents; ledgerSumCents: SignedCents } | null> {
    const row = await db
      .selectFrom('credit_accounts')
      .select('balance_cents')
      .select(
        // SUM over BIGINT returns NUMERIC, which pg gives back as a string; cast back to BIGINT.
        sql<number>`(
          SELECT COALESCE(SUM(l.amount_cents), 0)
          FROM credit_ledger_entries l
          WHERE l.customer_id = credit_accounts.customer_id
        )::bigint`.as('ledger_sum_cents'),
      )
      .where('customer_id', '=', customerId)
      .executeTakeFirst();
    if (!row) return null;

    return {
      balanceCents: cents(row.balance_cents),
      ledgerSumCents: signedCents(row.ledger_sum_cents),
    };
  }
}

function toAccount(row: Selectable<CreditAccountsTable>): CreditAccount {
  const { customer_id, balance_cents, created_at, updated_at } = row;

  return {
    customerId: customer_id,
    balanceCents: cents(balance_cents),
    createdAt: created_at,
    updatedAt: updated_at,
  };
}

function toLedgerEntry(row: Selectable<CreditLedgerEntriesTable>): CreditLedgerEntry {
  const {
    id,
    customer_id,
    type,
    amount_cents,
    balance_after_cents,
    reason,
    initiated_by,
    purchase_id,
    refund_id,
    idempotency_key,
    created_at,
  } = row;

  return {
    id,
    type,
    reason,
    customerId: customer_id,
    amountCents: signedCents(amount_cents),
    balanceAfterCents: cents(balance_after_cents),
    initiatedBy: initiated_by,
    purchaseId: purchase_id,
    refundId: refund_id,
    idempotencyKey: idempotency_key,
    createdAt: created_at,
  };
}
