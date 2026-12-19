import { Router } from 'express';
import type { Refund } from '../../domain/entities.js';
import { requireIdempotencyKey, uuidParam, type ListResponse } from '../../http/common.js';
import { getInitiatedBy } from '../../http/initiated-by.js';
import { cents } from '../../domain/money.js';
import { createRefundRequestSchema, type RefundResponse } from './refunds.contracts.js';
import type { RefundsService } from './refunds.service.js';

/**
 * POST /purchases/:purchaseId/refunds  (Idempotency-Key required) -> 201 RefundResponse
 *   Omit amountCents to refund everything still refundable.
 * GET  /purchases/:purchaseId/refunds  -> ListResponse<RefundResponse>, oldest first
 */
export function refundRoutes(service: RefundsService): Router {
  const router = Router();

  router.post('/purchases/:purchaseId/refunds', async (request, response) => {
    const body = createRefundRequestSchema.parse(request.body);
    const refund = await service.createRefund({
      purchaseId: uuidParam.parse(request.params.purchaseId),
      amountCents: body.amountCents === undefined ? undefined : cents(body.amountCents),
      reason: body.reason,
      initiatedBy: getInitiatedBy(request),
      idempotencyKey: requireIdempotencyKey(request),
    });
    response.status(201).json(toRefundResponse(refund));
  });

  router.get('/purchases/:purchaseId/refunds', async (request, response) => {
    const refunds = await service.listRefunds(uuidParam.parse(request.params.purchaseId));
    const body: ListResponse<RefundResponse> = { items: refunds.map(toRefundResponse) };
    response.json(body);
  });

  return router;
}

function toRefundResponse(refund: Refund): RefundResponse {
  return {
    id: refund.id,
    purchaseId: refund.purchaseId,
    amountCents: refund.amountCents,
    reason: refund.reason,
    initiatedBy: refund.initiatedBy,
    createdAt: refund.createdAt.toISOString(),
  };
}
