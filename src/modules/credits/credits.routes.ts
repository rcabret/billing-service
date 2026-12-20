import { Router, type Request } from 'express';
import type { CreditAccount, CreditLedgerEntry } from '../../domain/entities.js';
import { cents } from '../../domain/money.js';
import {
  listQuerySchema,
  requireIdempotencyKey,
  uuidParam,
  type ListResponse,
} from '../../http/common.js';
import { getInitiatedBy } from '../../http/initiated-by.js';
import {
  creditAdjustmentRequestSchema,
  type BalanceCheckResponse,
  type CreditAdjustmentResponse,
  type CreditBalanceResponse,
  type LedgerEntryResponse,
} from './credits.contracts.js';
import type { AdjustCreditInput, CreditsService, LedgerResult } from './credits.service.js';

/**
 * POST /customers/:customerId/credits/grants      (Idempotency-Key required)
 * POST /customers/:customerId/credits/deductions  (Idempotency-Key required)
 * GET  /customers/:customerId/credits/balance
 * GET  /customers/:customerId/credits/ledger      (audit history, newest first, ?limit=)
 * GET  /customers/:customerId/credits/verify      (audit check: balance == SUM(ledger)?)
 *
 * Handlers: parse with the contract schemas, call the service, map to response interfaces.
 */
export function creditRoutes(service: CreditsService): Router {
  const router = Router();

  router.post('/customers/:customerId/credits/grants', async (request, response) => {
    const result = await service.grant(toAdjustCreditInput(request));
    response.status(201).json(toAdjustmentResponse(result));
  });

  router.post('/customers/:customerId/credits/deductions', async (request, response) => {
    const result = await service.deduct(toAdjustCreditInput(request));
    response.status(201).json(toAdjustmentResponse(result));
  });

  router.get('/customers/:customerId/credits/balance', async (request, response) => {
    const account = await service.getBalance(uuidParam.parse(request.params.customerId));
    response.json(toBalanceResponse(account));
  });

  router.get('/customers/:customerId/credits/ledger', async (request, response) => {
    const customerId = uuidParam.parse(request.params.customerId);
    const entries = await service.listLedger(customerId, listQuerySchema.parse(request.query));
    const body: ListResponse<LedgerEntryResponse> = { items: entries.map(toLedgerEntryResponse) };
    response.json(body);
  });

  router.get('/customers/:customerId/credits/verify', async (request, response) => {
    const body: BalanceCheckResponse = await service.verifyBalance(
      uuidParam.parse(request.params.customerId),
    );
    response.json(body);
  });

  return router;
}

function toAdjustCreditInput(request: Request): AdjustCreditInput {
  const body = creditAdjustmentRequestSchema.parse(request.body);
  return {
    customerId: uuidParam.parse(request.params.customerId),
    amountCents: cents(body.amountCents),
    reason: body.reason,
    initiatedBy: getInitiatedBy(request),
    idempotencyKey: requireIdempotencyKey(request),
  };
}

function toAdjustmentResponse({ entry, account }: LedgerResult): CreditAdjustmentResponse {
  return { entry: toLedgerEntryResponse(entry), balance: toBalanceResponse(account) };
}

function toBalanceResponse(account: CreditAccount): CreditBalanceResponse {
  return {
    customerId: account.customerId,
    balanceCents: account.balanceCents,
    updatedAt: account.updatedAt.toISOString(),
  };
}

function toLedgerEntryResponse(entry: CreditLedgerEntry): LedgerEntryResponse {
  return {
    id: entry.id,
    type: entry.type,
    amountCents: entry.amountCents,
    balanceAfterCents: entry.balanceAfterCents,
    reason: entry.reason,
    initiatedBy: entry.initiatedBy,
    purchaseId: entry.purchaseId,
    refundId: entry.refundId,
    createdAt: entry.createdAt.toISOString(),
  };
}
