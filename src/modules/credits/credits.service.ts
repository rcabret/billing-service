import type { Db, Tx } from '../../db/client.js';
import { withTransaction } from '../../db/transaction.js';
import {
  LEDGER_ENTRY_SIGN,
  LedgerEntryType,
  type Initiator,
  type CreditAccount,
  type CreditLedgerEntry,
  type CustomerId,
  type PurchaseId,
  type RefundId,
} from '../../domain/entities.js';
import {
  IdempotencyConflictError,
  InsufficientCreditError,
  NotFoundError,
  ValidationError,
} from '../../domain/errors.js';
import { cents, signedCents, type Cents, type SignedCents } from '../../domain/money.js';
import type { ListQuery } from '../../http/common.js';
import type { CustomersClient } from '../../integrations/customers/customers-client.js';
import type { CreditsQueries } from './credits.queries.js';

export interface PostLedgerEntryInput {
  customerId: CustomerId;
  type: LedgerEntryType;
  /** Always positive. The sign comes from `type` (see LEDGER_ENTRY_SIGN). */
  amountCents: Cents;
  reason: string;
  initiatedBy: Initiator;
  idempotencyKey: string;
  purchaseId?: PurchaseId;
  refundId?: RefundId;
}

export interface AdjustCreditInput {
  customerId: CustomerId;
  amountCents: Cents;
  reason: string;
  initiatedBy: Initiator;
  idempotencyKey: string;
}

export interface LedgerResult {
  entry: CreditLedgerEntry;
  account: CreditAccount;
}

export interface BalanceCheck {
  customerId: CustomerId;
  balanceCents: Cents;
  ledgerSumCents: SignedCents;
  matches: boolean;
}

/**
 * The only code allowed to change a balance. Every change = one ledger row + balance update,
 * in the same transaction. Purchases and refunds call postLedgerEntry with their own tx.
 */
export class CreditsService {
  constructor(
    private readonly db: Db,
    private readonly queries: CreditsQueries,
    private readonly customers: CustomersClient,
  ) {}

  /** Verify the customer exists upstream, then post a positive GRANT entry. */
  async grant(input: AdjustCreditInput): Promise<LedgerResult> {
    await this.assertCustomerExists(input.customerId);
    return withTransaction(this.db, (tx) =>
      this.postLedgerEntry(tx, { ...input, type: LedgerEntryType.Grant }),
    );
  }

  /** Post a negative DEDUCTION entry. Throws InsufficientCreditError if it would go below 0. */
  async deduct(input: AdjustCreditInput): Promise<LedgerResult> {
    await this.assertCustomerExists(input.customerId);
    return withTransaction(this.db, (tx) =>
      this.postLedgerEntry(tx, { ...input, type: LedgerEntryType.Deduction }),
    );
  }

  /** Returns a zero balance for a customer with no account yet (after checking they exist). */
  async getBalance(customerId: CustomerId): Promise<CreditAccount> {
    await this.assertCustomerExists(customerId);
    const account = await this.queries.findAccount(this.db, customerId);
    if (account) return account;

    const now = new Date();
    return { customerId, balanceCents: cents(0), createdAt: now, updatedAt: now };
  }

  /**
   * Audit check: does the cached balance equal the sum of the ledger? It always should, because
   * both change in the same transaction; a mismatch means data was changed outside postLedgerEntry.
   */
  async verifyBalance(customerId: CustomerId): Promise<BalanceCheck> {
    await this.assertCustomerExists(customerId);
    const found = await this.queries.findBalanceAndLedgerSum(this.db, customerId);
    // No account yet: nothing was ever posted, so both are zero.
    const balanceCents = found?.balanceCents ?? cents(0);
    const ledgerSumCents = found?.ledgerSumCents ?? signedCents(0);

    return {
      customerId,
      balanceCents,
      ledgerSumCents,
      // Cents and SignedCents are different brands, so compare their numeric difference.
      matches: balanceCents - ledgerSumCents === 0,
    };
  }

  /** Newest first. */
  async listLedger(customerId: CustomerId, query: ListQuery): Promise<CreditLedgerEntry[]> {
    await this.assertCustomerExists(customerId);
    return this.queries.listLedgerEntries(this.db, customerId, query);
  }

  /**
   * Lock (creating if needed) the customer's account in the caller's tx. Purchases call this
   * before inserting the purchase row, which references credit_accounts.
   */
  async lockAccount(tx: Tx, customerId: CustomerId): Promise<CreditAccount> {
    return this.queries.lockOrCreateAccount(tx, customerId);
  }

  /**
   * Core primitive, runs inside the caller's transaction:
   * lock account -> check idempotency -> check balance -> insert entry -> update balance.
   * The lock comes first, so concurrent calls for one customer run one at a time.
   */
  async postLedgerEntry(tx: Tx, input: PostLedgerEntryInput): Promise<LedgerResult> {
    if (input.amountCents <= 0) {
      throw new ValidationError('Ledger amount must be positive');
    }
    const amount = signedCents(LEDGER_ENTRY_SIGN[input.type] * input.amountCents);
    const account = await this.queries.lockOrCreateAccount(tx, input.customerId);

    // A retry with the same key returns the original entry instead of moving money twice.
    const existing = await this.queries.findLedgerEntryByIdempotencyKey(tx, input.idempotencyKey);
    if (existing) {
      const sameRequest =
        existing.customerId === input.customerId &&
        existing.type === input.type &&
        existing.amountCents === amount;
      if (!sameRequest) {
        throw new IdempotencyConflictError('Idempotency key was already used for another request');
      }
      return { entry: existing, account };
    }

    const newBalance = account.balanceCents + amount;
    if (newBalance < 0) {
      throw new InsufficientCreditError(
        `Balance ${account.balanceCents} is too low for a debit of ${input.amountCents}`,
      );
    }

    const entry = await this.queries.insertLedgerEntry(tx, {
      customerId: input.customerId,
      type: input.type,
      amountCents: amount,
      balanceAfterCents: cents(newBalance),
      reason: input.reason,
      initiatedBy: input.initiatedBy,
      purchaseId: input.purchaseId ?? null,
      refundId: input.refundId ?? null,
      idempotencyKey: input.idempotencyKey,
    });
    const updated = await this.queries.updateBalance(tx, account, cents(newBalance));
    return { entry, account: updated };
  }

  private async assertCustomerExists(customerId: CustomerId): Promise<void> {
    const customer = await this.customers.getCustomer(customerId);
    if (!customer) {
      throw new NotFoundError(`Customer ${customerId} not found`);
    }
  }
}
