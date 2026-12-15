import type { Router } from 'express';
import { NotImplementedError } from '../../domain/errors.js';
import type { RefundsService } from './refunds.service.js';

/**
 * POST /purchases/:purchaseId/refunds  (Idempotency-Key required) -> 201 RefundResponse
 * GET  /purchases/:purchaseId/refunds  -> RefundResponse[]
 */
export function refundRoutes(service: RefundsService): Router {
  throw new NotImplementedError('refundRoutes');
}
