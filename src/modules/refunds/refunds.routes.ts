import type { FastifyInstance } from 'fastify';
import { NotImplementedError } from '../../domain/errors.js';
import type { RefundsService } from './refunds.service.js';

/**
 * POST /purchases/:purchaseId/refunds  (Idempotency-Key required) -> 201 RefundResponse
 * GET  /purchases/:purchaseId/refunds  -> RefundResponse[]
 */
export function registerRefundRoutes(app: FastifyInstance, service: RefundsService): void {
  throw new NotImplementedError('registerRefundRoutes');
}
