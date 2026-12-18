import type { Selectable } from 'kysely';
import type { DbOrTx, Tx } from '../../db/client.js';
import type { RefundsTable } from '../../db/schema.js';
import type { PurchaseId, Refund } from '../../domain/entities.js';
import { cents } from '../../domain/money.js';

export type NewRefund = Omit<Refund, 'createdAt'>;

/** Data access only. No business rules here. */
export class RefundsRepository {
  async insert(tx: Tx, refund: NewRefund): Promise<Refund> {
    const row = await tx
      .insertInto('refunds')
      .values({
        id: refund.id,
        purchase_id: refund.purchaseId,
        amount_cents: refund.amountCents,
        reason: refund.reason,
        initiated_by: refund.initiatedBy,
        idempotency_key: refund.idempotencyKey,
      })
      .returningAll()
      .executeTakeFirstOrThrow();
    return toRefund(row);
  }

  async findByIdempotencyKey(db: DbOrTx, key: string): Promise<Refund | null> {
    const row = await db
      .selectFrom('refunds')
      .selectAll()
      .where('idempotency_key', '=', key)
      .executeTakeFirst();
    return row ? toRefund(row) : null;
  }

  /** Oldest first. */
  async listByPurchase(db: DbOrTx, purchaseId: PurchaseId): Promise<Refund[]> {
    const rows = await db
      .selectFrom('refunds')
      .selectAll()
      .where('purchase_id', '=', purchaseId)
      .orderBy('created_at', 'asc')
      .orderBy('id', 'asc')
      .execute();
    return rows.map(toRefund);
  }
}

function toRefund(row: Selectable<RefundsTable>): Refund {
  const { id, purchase_id, amount_cents, reason, initiated_by, idempotency_key, created_at } = row;

  return {
    id,
    reason,
    purchaseId: purchase_id,
    amountCents: cents(amount_cents),
    initiatedBy: initiated_by,
    idempotencyKey: idempotency_key,
    createdAt: created_at,
  };
}
