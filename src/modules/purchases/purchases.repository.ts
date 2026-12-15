import type { DbOrTx, Tx } from '../../db/client.js';
import type {
  CustomerId,
  Purchase,
  PurchaseEvent,
  PurchaseId,
  PurchaseStatus,
  ShipmentJob,
} from '../../domain/entities.js';
import { NotImplementedError } from '../../domain/errors.js';
import type { GetCustomerResponse, GetProductResponse } from '../../integrations/types.js';
import type { Page, PageQuery } from '../../http/common.js';

export interface NewPurchase extends Omit<Purchase, 'createdAt' | 'updatedAt' | 'refundedCents'> {
  productSnapshot: GetProductResponse;
  customerSnapshot: GetCustomerResponse;
}

export class PurchasesRepository {
  async insert(tx: Tx, purchase: NewPurchase): Promise<Purchase> {
    throw new NotImplementedError('PurchasesRepository.insert');
  }

  async findById(db: DbOrTx, id: PurchaseId): Promise<Purchase | null> {
    throw new NotImplementedError('PurchasesRepository.findById');
  }

  /** SELECT ... FOR UPDATE, used by refunds and the shipment worker. */
  async lockById(tx: Tx, id: PurchaseId): Promise<Purchase | null> {
    throw new NotImplementedError('PurchasesRepository.lockById');
  }

  async findByIdempotencyKey(db: DbOrTx, key: string): Promise<Purchase | null> {
    throw new NotImplementedError('PurchasesRepository.findByIdempotencyKey');
  }

  async listByCustomer(
    db: DbOrTx,
    customerId: CustomerId,
    page: PageQuery,
  ): Promise<Page<Purchase>> {
    throw new NotImplementedError('PurchasesRepository.listByCustomer');
  }

  /** Updates status (and optional fields) and appends a purchase_events row in the same tx. */
  async transition(
    tx: Tx,
    purchase: Purchase,
    to: PurchaseStatus,
    changes: Partial<Pick<Purchase, 'shipmentId' | 'refundedCents'>>,
    detail?: Record<string, unknown>,
  ): Promise<Purchase> {
    throw new NotImplementedError('PurchasesRepository.transition');
  }

  async listEvents(db: DbOrTx, id: PurchaseId): Promise<PurchaseEvent[]> {
    throw new NotImplementedError('PurchasesRepository.listEvents');
  }

  async insertShipmentJob(tx: Tx, purchaseId: PurchaseId): Promise<ShipmentJob> {
    throw new NotImplementedError('PurchasesRepository.insertShipmentJob');
  }
}
