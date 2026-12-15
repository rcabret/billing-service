import type { Db } from '../../db/client.js';
import type {
  Actor,
  CustomerId,
  Purchase,
  PurchaseEvent,
  PurchaseId,
} from '../../domain/entities.js';
import { NotImplementedError } from '../../domain/errors.js';
import type { Page, PageQuery } from '../../http/common.js';
import type { CustomersClient } from '../../integrations/customers/customers-client.js';
import type { ProductsClient } from '../../integrations/products/products-client.js';
import type { ShipmentDispatcher } from '../../workers/shipment-dispatcher.js';
import type { CreditsService } from '../credits/credits.service.js';
import type { PurchasesRepository } from './purchases.repository.js';

export interface CreatePurchaseInput {
  customerId: CustomerId;
  productId: string;
  quantity: number;
  actor: Actor;
  idempotencyKey: string;
}

export class PurchasesService {
  constructor(
    private readonly db: Db,
    private readonly repo: PurchasesRepository,
    private readonly credits: CreditsService,
    private readonly customers: CustomersClient,
    private readonly products: ProductsClient,
    private readonly dispatcher: ShipmentDispatcher,
  ) {}

  /**
   * Purchase flow:
   *  1. Return the existing purchase if this idempotency key was already used.
   *  2. Fetch customer + product fresh from upstream (outside the tx). Snapshot price & address.
   *  3. In ONE transaction: insert purchase (PENDING_SHIPMENT), post PURCHASE_DEBIT ledger entry,
   *     insert shipment_jobs row (outbox).
   *  4. After commit, try the shipment once inline via dispatcher.dispatch(purchaseId) so the
   *     happy path returns SHIPPED. If it fails, the purchase and debit persist and the worker retries.
   */
  async createPurchase(input: CreatePurchaseInput): Promise<Purchase> {
    throw new NotImplementedError('PurchasesService.createPurchase');
  }

  async getPurchase(purchaseId: PurchaseId): Promise<Purchase> {
    throw new NotImplementedError('PurchasesService.getPurchase');
  }

  async listPurchases(customerId: CustomerId, page: PageQuery): Promise<Page<Purchase>> {
    throw new NotImplementedError('PurchasesService.listPurchases');
  }

  /** Status history for the audit trail / CS UI. */
  async getPurchaseHistory(purchaseId: PurchaseId): Promise<PurchaseEvent[]> {
    throw new NotImplementedError('PurchasesService.getPurchaseHistory');
  }
}
