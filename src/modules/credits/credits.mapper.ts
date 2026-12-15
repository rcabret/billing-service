import type { CreditAccount, CreditLedgerEntry } from '../../domain/entities.js';
import { NotImplementedError } from '../../domain/errors.js';
import type { CreditBalanceResponse, LedgerEntryResponse } from './credits.contracts.js';

export function toCreditBalanceResponse(account: CreditAccount): CreditBalanceResponse {
  throw new NotImplementedError('toCreditBalanceResponse');
}

export function toLedgerEntryResponse(entry: CreditLedgerEntry): LedgerEntryResponse {
  throw new NotImplementedError('toLedgerEntryResponse');
}
