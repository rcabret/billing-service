import type { DbOrTx, Tx } from '../../db/client.js';
import type { CreditAccount, CreditLedgerEntry, CustomerId } from '../../domain/entities.js';
import { NotImplementedError } from '../../domain/errors.js';
import type { Page, PageQuery } from '../../http/common.js';

export type NewLedgerEntry = Omit<CreditLedgerEntry, 'id' | 'createdAt'>;

/** Data access only. No business rules here. */
export class CreditsRepository {
  async findAccount(db: DbOrTx, customerId: CustomerId): Promise<CreditAccount | null> {
    throw new NotImplementedError('CreditsRepository.findAccount');
  }

  /** SELECT ... FOR UPDATE. Creates a zero-balance account first if none exists. */
  async lockOrCreateAccount(tx: Tx, customerId: CustomerId): Promise<CreditAccount> {
    throw new NotImplementedError('CreditsRepository.lockOrCreateAccount');
  }

  async updateBalance(
    tx: Tx,
    account: CreditAccount,
    newBalanceCents: number,
  ): Promise<CreditAccount> {
    throw new NotImplementedError('CreditsRepository.updateBalance');
  }

  async insertLedgerEntry(tx: Tx, entry: NewLedgerEntry): Promise<CreditLedgerEntry> {
    throw new NotImplementedError('CreditsRepository.insertLedgerEntry');
  }

  async findLedgerEntryByIdempotencyKey(
    db: DbOrTx,
    key: string,
  ): Promise<CreditLedgerEntry | null> {
    throw new NotImplementedError('CreditsRepository.findLedgerEntryByIdempotencyKey');
  }

  async listLedgerEntries(
    db: DbOrTx,
    customerId: CustomerId,
    page: PageQuery,
  ): Promise<Page<CreditLedgerEntry>> {
    throw new NotImplementedError('CreditsRepository.listLedgerEntries');
  }
}
