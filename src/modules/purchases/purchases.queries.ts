import { randomUUID } from 'node:crypto';
import { sql, type Selectable } from 'kysely';
import type { DbOrTx, Tx } from '../../db/client.js';
import type { PurchaseEventsTable, PurchasesTable } from '../../db/schema.js';
import type {
  CustomerId,
  Purchase,
  PurchaseEvent,
  PurchaseId,
  PurchaseStatus,
} from '../../domain/entities.js';
import { cents } from '../../domain/money.js';
import { DEFAULT_LIST_LIMIT, type ListQuery } from '../../http/common.js';

export type NewPurchase = Omit<Purchase, 'createdAt' | 'updatedAt' | 'refundedCents'>;

export interface PurchaseFilter {
  customerId?: CustomerId;
}

/** Data access only. No business rules here: callers check transitions with assertTransition. */
export class PurchasesQueries {
  /** Inserts the purchase and its first purchase_events row (null -> initial status). */
  async insert(tx: Tx, purchase: NewPurchase): Promise<Purchase> {
    const row = await tx
      .insertInto('purchases')
      .values({
        id: purchase.id,
        customer_id: purchase.customerId,
        product_id: purchase.productId,
        product_sku: purchase.productSku,
        product_name: purchase.productName,
        unit_price_cents: purchase.unitPriceCents,
        quantity: purchase.quantity,
        total_cents: purchase.totalCents,
        status: purchase.status,
        shipping_address: purchase.shippingAddress,
        shipment_id: purchase.shipmentId,
        idempotency_key: purchase.idempotencyKey,
        initiated_by: purchase.initiatedBy,
      })
      .returningAll()
      .executeTakeFirstOrThrow();

    await this.insertEvent(tx, purchase.id, null, purchase.status, null);
    return toPurchase(row);
  }

  async findById(db: DbOrTx, id: PurchaseId): Promise<Purchase | null> {
    const row = await db
      .selectFrom('purchases')
      .selectAll()
      .where('id', '=', id)
      .executeTakeFirst();
    return row ? toPurchase(row) : null;
  }

  /** SELECT ... FOR UPDATE, used by refunds and shipment status updates. */
  async lockById(tx: Tx, id: PurchaseId): Promise<Purchase | null> {
    const row = await tx
      .selectFrom('purchases')
      .selectAll()
      .where('id', '=', id)
      .forUpdate()
      .executeTakeFirst();
    return row ? toPurchase(row) : null;
  }

  async findByIdempotencyKey(db: DbOrTx, key: string): Promise<Purchase | null> {
    const row = await db
      .selectFrom('purchases')
      .selectAll()
      .where('idempotency_key', '=', key)
      .executeTakeFirst();
    return row ? toPurchase(row) : null;
  }

  /** Newest first. Without a customerId it lists every customer's purchases. */
  async list(db: DbOrTx, filter: PurchaseFilter, query: ListQuery): Promise<Purchase[]> {
    let select = db.selectFrom('purchases').selectAll();
    if (filter.customerId !== undefined) {
      select = select.where('customer_id', '=', filter.customerId);
    }
    const rows = await select
      .orderBy('created_at', 'desc')
      .orderBy('id', 'desc')
      .limit(query.limit ?? DEFAULT_LIST_LIMIT)
      .execute();
    return rows.map(toPurchase);
  }

  /** Updates status (and optional fields) and appends a purchase_events row in the same tx. */
  async transition(
    tx: Tx,
    purchase: Purchase,
    to: PurchaseStatus,
    changes: Partial<Pick<Purchase, 'shipmentId' | 'refundedCents'>>,
    detail?: Record<string, unknown>,
  ): Promise<Purchase> {
    const row = await tx
      .updateTable('purchases')
      .set({
        status: to,
        shipment_id: changes.shipmentId,
        refunded_cents: changes.refundedCents,
        updated_at: sql<Date>`now()`,
      })
      .where('id', '=', purchase.id)
      .returningAll()
      .executeTakeFirstOrThrow();

    await this.insertEvent(tx, purchase.id, purchase.status, to, detail ?? null);
    return toPurchase(row);
  }

  /** Oldest first: the purchase's status history. */
  async listEvents(db: DbOrTx, id: PurchaseId): Promise<PurchaseEvent[]> {
    const rows = await db
      .selectFrom('purchase_events')
      .selectAll()
      .where('purchase_id', '=', id)
      .orderBy('created_at', 'asc')
      .execute();
    return rows.map(toPurchaseEvent);
  }

  private async insertEvent(
    tx: Tx,
    purchaseId: PurchaseId,
    from: PurchaseStatus | null,
    to: PurchaseStatus,
    detail: Record<string, unknown> | null,
  ): Promise<void> {
    await tx
      .insertInto('purchase_events')
      .values({
        id: randomUUID(),
        purchase_id: purchaseId,
        from_status: from,
        to_status: to,
        detail,
        // clock_timestamp(), not now(): one tx can append several events (e.g. SHIPMENT_FAILED
        // then REFUNDED), and now() would give them all the same time.
        created_at: sql<Date>`clock_timestamp()`,
      })
      .execute();
  }
}

function toPurchase(row: Selectable<PurchasesTable>): Purchase {
  return {
    id: row.id,
    customerId: row.customer_id,
    productId: row.product_id,
    productSku: row.product_sku,
    productName: row.product_name,
    unitPriceCents: cents(row.unit_price_cents),
    quantity: row.quantity,
    totalCents: cents(row.total_cents),
    refundedCents: cents(row.refunded_cents),
    status: row.status,
    shippingAddress: row.shipping_address,
    shipmentId: row.shipment_id,
    idempotencyKey: row.idempotency_key,
    initiatedBy: row.initiated_by,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function toPurchaseEvent(row: Selectable<PurchaseEventsTable>): PurchaseEvent {
  return {
    id: row.id,
    purchaseId: row.purchase_id,
    fromStatus: row.from_status,
    toStatus: row.to_status,
    detail: row.detail,
    createdAt: row.created_at,
  };
}
