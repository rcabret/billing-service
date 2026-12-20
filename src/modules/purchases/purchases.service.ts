import { randomUUID } from 'node:crypto';
import type { Db, Tx } from '../../db/client.js';
import { withTransaction } from '../../db/transaction.js';
import {
  LedgerEntryType,
  PurchaseStatus,
  type Initiator,
  type CustomerId,
  type Purchase,
  type PurchaseEvent,
  type PurchaseId,
} from '../../domain/entities.js';
import { IdempotencyConflictError, NotFoundError } from '../../domain/errors.js';
import { cents, usdToCents } from '../../domain/money.js';
import { assertTransition } from '../../domain/purchase-state.js';
import type { ListQuery } from '../../http/common.js';
import type { CustomersClient } from '../../integrations/customers/customers-client.js';
import type { ProductsClient } from '../../integrations/products/products-client.js';
import type { ShipmentsClient } from '../../integrations/shipments/shipments-client.js';
import type { CreditsService } from '../credits/credits.service.js';
import type { RefundsService } from '../refunds/refunds.service.js';
import type { PurchasesQueries } from './purchases.queries.js';

export interface CreatePurchaseInput {
  customerId: CustomerId;
  productId: string;
  quantity: number;
  initiatedBy: Initiator;
  idempotencyKey: string;
}

export class PurchasesService {
  constructor(
    private readonly db: Db,
    private readonly queries: PurchasesQueries,
    private readonly credits: CreditsService,
    private readonly customers: CustomersClient,
    private readonly products: ProductsClient,
    private readonly shipments: ShipmentsClient,
    private readonly refunds: RefundsService,
  ) {}

  /**
   * Purchase flow:
   *  1. Return the existing purchase if this idempotency key was already used.
   *  2. Fetch customer + product fresh from upstream (outside the tx). Snapshot price & address.
   *  3. In ONE transaction: insert purchase (PENDING_SHIPMENT), post PURCHASE_DEBIT ledger entry.
   *  4. After commit, call CreateShipment:
   *     - success: purchase -> SHIPPED with shipmentId
   *     - failure: purchase -> SHIPMENT_FAILED, then full auto-refund via RefundsService
   *       (initiated by 'system'). The debit, failure and refund all stay on record.
   */
  async createPurchase(input: CreatePurchaseInput): Promise<Purchase> {
    const existing = await this.queries.findByIdempotencyKey(this.db, input.idempotencyKey);
    if (existing) {
      assertSameRequest(existing, input);
      return existing;
    }

    const [customer, product] = await Promise.all([
      this.customers.getCustomer(input.customerId),
      this.products.getProduct(input.productId),
    ]);
    if (!customer) throw new NotFoundError(`Customer ${input.customerId} not found`);
    if (!product) throw new NotFoundError(`Product ${input.productId} not found`);

    const unitPriceCents = usdToCents(product.price);
    const totalCents = cents(unitPriceCents * input.quantity);
    const purchaseId = randomUUID();

    const purchase = await withTransaction(this.db, async (tx) => {
      // The account row must exist before the purchase row, which references it.
      await this.credits.lockAccount(tx, input.customerId);
      const created = await this.queries.insert(tx, {
        id: purchaseId,
        customerId: input.customerId,
        productId: product.id,
        productSku: product.sku,
        productName: product.name,
        unitPriceCents,
        quantity: input.quantity,
        totalCents,
        status: PurchaseStatus.PendingShipment,
        shippingAddress: customer.shippingAddress,
        shipmentId: null,
        idempotencyKey: input.idempotencyKey,
        initiatedBy: input.initiatedBy,
      });
      // Throws InsufficientCreditError, which rolls back the purchase row too.
      await this.credits.postLedgerEntry(tx, {
        customerId: input.customerId,
        type: LedgerEntryType.PurchaseDebit,
        amountCents: totalCents,
        reason: `Purchase of ${input.quantity} x ${product.sku}`,
        initiatedBy: input.initiatedBy,
        idempotencyKey: `purchase:${purchaseId}`,
        purchaseId,
      });
      return created;
    });

    // Called only after the debit has committed: never call upstream inside a transaction.
    return this.ship(purchase);
  }

  async getPurchase(purchaseId: PurchaseId): Promise<Purchase> {
    const purchase = await this.queries.findById(this.db, purchaseId);
    if (!purchase) throw new NotFoundError(`Purchase ${purchaseId} not found`);
    return purchase;
  }

  /** One customer's purchases, newest first. */
  async listPurchases(customerId: CustomerId, query: ListQuery): Promise<Purchase[]> {
    const customer = await this.customers.getCustomer(customerId);
    if (!customer) throw new NotFoundError(`Customer ${customerId} not found`);
    return this.queries.list(this.db, { customerId }, query);
  }

  /** Every customer's purchases, newest first. */
  async listAllPurchases(query: ListQuery): Promise<Purchase[]> {
    return this.queries.list(this.db, {}, query);
  }

  /** Status history for the audit trail / CS UI. */
  async getPurchaseHistory(purchaseId: PurchaseId): Promise<PurchaseEvent[]> {
    await this.getPurchase(purchaseId);
    return this.queries.listEvents(this.db, purchaseId);
  }

  private async ship(purchase: Purchase): Promise<Purchase> {
    let shipmentId: string;
    try {
      const shipment = await this.shipments.createShipment({
        shippingAddress: purchase.shippingAddress,
        products: [{ sku: purchase.productSku, quantity: purchase.quantity }],
      });
      shipmentId = shipment.id;
    } catch (error) {
      return this.refundFailedShipment(purchase, error);
    }

    return withTransaction(this.db, async (tx) => {
      const locked = await this.lock(tx, purchase.id);
      assertTransition(locked.status, PurchaseStatus.Shipped);
      return this.queries.transition(tx, locked, PurchaseStatus.Shipped, { shipmentId });
    });
  }

  /**
   * CreateShipment failed: in one tx, mark the purchase SHIPMENT_FAILED and refund it in full.
   * The debit, the failure and the refund all stay on record. Returns the REFUNDED purchase.
   */
  private async refundFailedShipment(purchase: Purchase, error: unknown): Promise<Purchase> {
    const message = error instanceof Error ? error.message : String(error);

    return withTransaction(this.db, async (tx) => {
      const locked = await this.lock(tx, purchase.id);
      assertTransition(locked.status, PurchaseStatus.ShipmentFailed);
      await this.queries.transition(
        tx,
        locked,
        PurchaseStatus.ShipmentFailed,
        {},
        { error: message },
      );
      await this.refunds.refundInTx(tx, {
        purchaseId: purchase.id,
        reason: 'Automatic refund: shipment failed',
        initiatedBy: 'system',
        idempotencyKey: `shipment-failed:${purchase.id}`,
      });
      return this.lock(tx, purchase.id);
    });
  }

  private async lock(tx: Tx, purchaseId: PurchaseId): Promise<Purchase> {
    const purchase = await this.queries.lockById(tx, purchaseId);
    if (!purchase) throw new NotFoundError(`Purchase ${purchaseId} not found`);
    return purchase;
  }
}

/** A reused idempotency key must describe the same purchase. */
function assertSameRequest(existing: Purchase, input: CreatePurchaseInput): void {
  const same =
    existing.customerId === input.customerId &&
    existing.productId === input.productId &&
    existing.quantity === input.quantity;
  if (!same) {
    throw new IdempotencyConflictError('Idempotency key was already used for another purchase');
  }
}
