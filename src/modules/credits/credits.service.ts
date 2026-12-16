import type { Db, Tx } from '../../db/client.js';
import type {
  Actor,
  CreditAccount,
  CreditLedgerEntry,
  CustomerId,
  LedgerEntryType,
  PurchaseId,
  RefundId,
} from '../../domain/entities.js';
import { NotImplementedError } from '../../domain/errors.js';
import type { Cents } from '../../domain/money.js';
import type { ListQuery } from '../../http/common.js';
import type { CustomersClient } from '../../integrations/customers/customers-client.js';
import type { CreditsRepository } from './credits.repository.js';

export interface PostLedgerEntryInput {
  customerId: CustomerId;
  type: LedgerEntryType;
  /** Always positive. The sign comes from `type` (see LEDGER_ENTRY_SIGN). */
  amountCents: Cents;
  reason: string;
  actor: Actor;
  idempotencyKey: string;
  purchaseId?: PurchaseId;
  refundId?: RefundId;
}

export interface AdjustCreditInput {
  customerId: CustomerId;
  amountCents: Cents;
  reason: string;
  actor: Actor;
  idempotencyKey: string;
}

export interface LedgerResult {
  entry: CreditLedgerEntry;
  account: CreditAccount;
}

/**
 * The only code allowed to change a balance. Every change = one ledger row + balance update,
 * in the same transaction. Purchases and refunds call postLedgerEntry with their own tx.
 */
export class CreditsService {
  constructor(
    private readonly db: Db,
    private readonly repo: CreditsRepository,
    private readonly customers: CustomersClient,
  ) {}

  /** Verify the customer exists upstream, then post a positive GRANT entry. */
  async grant(input: AdjustCreditInput): Promise<LedgerResult> {
    throw new NotImplementedError('CreditsService.grant');
  }

  /** Post a negative DEDUCTION entry. Throws InsufficientCreditError if it would go below 0. */
  async deduct(input: AdjustCreditInput): Promise<LedgerResult> {
    throw new NotImplementedError('CreditsService.deduct');
  }

  /** Returns a zero balance for a customer with no account yet (after checking they exist). */
  async getBalance(customerId: CustomerId): Promise<CreditAccount> {
    throw new NotImplementedError('CreditsService.getBalance');
  }

  async listLedger(customerId: CustomerId, query: ListQuery): Promise<CreditLedgerEntry[]> {
    throw new NotImplementedError('CreditsService.listLedger');
  }

  /**
   * Core primitive, runs inside the caller's transaction:
   * lock account -> check idempotency -> check balance -> insert entry -> update balance.
   */
  async postLedgerEntry(tx: Tx, input: PostLedgerEntryInput): Promise<LedgerResult> {
    throw new NotImplementedError('CreditsService.postLedgerEntry');
  }
}
