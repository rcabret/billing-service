import { randomUUID } from 'node:crypto';
import type { Db, Tx } from '../../db/client.js';
import { withTransaction } from '../../db/transaction.js';
import {
  LedgerEntryType,
  type Initiator,
  type PurchaseId,
  type Refund,
} from '../../domain/entities.js';
import {
  IdempotencyConflictError,
  NotFoundError,
  RefundExceedsPurchaseError,
  ValidationError,
} from '../../domain/errors.js';
import { cents, type Cents } from '../../domain/money.js';
import {
  assertTransition,
  refundableCents,
  statusAfterRefund,
} from '../../domain/purchase-state.js';
import type { CreditsService } from '../credits/credits.service.js';
import type { PurchasesRepository } from '../purchases/purchases.repository.js';
import type { RefundsRepository } from './refunds.repository.js';

export interface CreateRefundInput {
  purchaseId: PurchaseId;
  /** Undefined = refund everything still refundable. */
  amountCents?: Cents;
  reason: string;
  initiatedBy: Initiator;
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
    return withTransaction(this.db, (tx) => this.refundInTx(tx, input));
  }

  /**
   * In the caller's tx: lock purchase -> validate amount <= refundable -> insert refund ->
   * post REFUND ledger entry -> transition purchase (PARTIALLY_REFUNDED / REFUNDED).
   * Also used by PurchasesService to auto-refund a purchase whose shipment failed.
   */
  async refundInTx(tx: Tx, input: CreateRefundInput): Promise<Refund> {
    // Locking the purchase first makes concurrent refunds of it run one at a time.
    const purchase = await this.purchases.lockById(tx, input.purchaseId);
    if (!purchase) throw new NotFoundError(`Purchase ${input.purchaseId} not found`);

    const existing = await this.repo.findByIdempotencyKey(tx, input.idempotencyKey);
    if (existing) {
      const sameRequest =
        existing.purchaseId === input.purchaseId &&
        (input.amountCents === undefined || existing.amountCents === input.amountCents);
      if (!sameRequest) {
        throw new IdempotencyConflictError('Idempotency key was already used for another refund');
      }
      return existing;
    }

    const refundable = refundableCents(purchase);
    if (refundable === 0) {
      throw new RefundExceedsPurchaseError(`Purchase ${purchase.id} is already fully refunded`);
    }
    const amount = input.amountCents ?? refundable;
    if (amount <= 0) {
      throw new ValidationError('Refund amount must be positive');
    }
    if (amount > refundable) {
      throw new RefundExceedsPurchaseError(
        `Refund of ${amount} exceeds the ${refundable} still refundable`,
      );
    }
    // Throws for purchases that can't be refunded yet, e.g. still PENDING_SHIPMENT.
    const nextStatus = statusAfterRefund(purchase, amount);
    assertTransition(purchase.status, nextStatus);

    const refund = await this.repo.insert(tx, {
      id: randomUUID(),
      purchaseId: purchase.id,
      amountCents: amount,
      reason: input.reason,
      initiatedBy: input.initiatedBy,
      idempotencyKey: input.idempotencyKey,
    });
    await this.credits.postLedgerEntry(tx, {
      customerId: purchase.customerId,
      type: LedgerEntryType.Refund,
      amountCents: amount,
      reason: input.reason,
      initiatedBy: input.initiatedBy,
      idempotencyKey: `refund:${refund.id}`,
      purchaseId: purchase.id,
      refundId: refund.id,
    });
    await this.purchases.transition(
      tx,
      purchase,
      nextStatus,
      { refundedCents: cents(purchase.refundedCents + amount) },
      { refundId: refund.id, amountCents: amount },
    );
    return refund;
  }

  /** Oldest first. */
  async listRefunds(purchaseId: PurchaseId): Promise<Refund[]> {
    const purchase = await this.purchases.findById(this.db, purchaseId);
    if (!purchase) throw new NotFoundError(`Purchase ${purchaseId} not found`);
    return this.repo.listByPurchase(this.db, purchaseId);
  }
}
