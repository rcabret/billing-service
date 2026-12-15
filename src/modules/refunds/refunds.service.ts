import type { Db, Tx } from '../../db/client.js';
import type { Actor, PurchaseId, Refund } from '../../domain/entities.js';
import { NotImplementedError } from '../../domain/errors.js';
import type { Cents } from '../../domain/money.js';
import type { CreditsService } from '../credits/credits.service.js';
import type { PurchasesRepository } from '../purchases/purchases.repository.js';
import type { RefundsRepository } from './refunds.repository.js';

export interface CreateRefundInput {
  purchaseId: PurchaseId;
  /** Undefined = refund everything still refundable. */
  amountCents?: Cents;
  reason: string;
  actor: Actor;
  idempotencyKey: string;
}

export class RefundsService {
  constructor(
    private readonly db: Db,
    private readonly repo: RefundsRepository,
    private readonly purchases: PurchasesRepository,
    private readonly credits: CreditsService,
  ) {}

  /** Opens a transaction and delegates to refundInTx. */
  async createRefund(input: CreateRefundInput): Promise<Refund> {
    throw new NotImplementedError('RefundsService.createRefund');
  }

  /**
   * In the caller's tx: lock purchase -> validate amount <= refundable -> insert refund ->
   * post REFUND ledger entry -> transition purchase (PARTIALLY_REFUNDED / REFUNDED).
   * Also used by the shipment worker to auto-refund a purchase whose shipment failed for good.
   */
  async refundInTx(tx: Tx, input: CreateRefundInput): Promise<Refund> {
    throw new NotImplementedError('RefundsService.refundInTx');
  }

  async listRefunds(purchaseId: PurchaseId): Promise<Refund[]> {
    throw new NotImplementedError('RefundsService.listRefunds');
  }
}
