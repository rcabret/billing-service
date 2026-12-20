import { z } from 'zod';
import type { LedgerEntryType } from '../../domain/entities.js';

/** POST /customers/:customerId/credits/grants and /deductions */
export interface CreditAdjustmentRequest {
  amountCents: number;
  reason: string;
}

export const creditAdjustmentRequestSchema: z.ZodType<CreditAdjustmentRequest> = z.object({
  amountCents: z.number().int().positive(),
  reason: z.string().min(1).max(500),
});

/** GET /customers/:customerId/credits/balance */
export interface CreditBalanceResponse {
  customerId: string;
  balanceCents: number;
  updatedAt: string;
}

/** One row of GET /customers/:customerId/credits/ledger */
export interface LedgerEntryResponse {
  id: string;
  type: LedgerEntryType;
  amountCents: number;
  balanceAfterCents: number;
  reason: string;
  initiatedBy: string;
  purchaseId: string | null;
  refundId: string | null;
  createdAt: string;
}

/** Response to a grant or deduction. */
export interface CreditAdjustmentResponse {
  entry: LedgerEntryResponse;
  balance: CreditBalanceResponse;
}

/** GET /customers/:customerId/credits/verify: does the cached balance match the ledger? */
export interface BalanceCheckResponse {
  customerId: string;
  balanceCents: number;
  ledgerSumCents: number;
  matches: boolean;
}
