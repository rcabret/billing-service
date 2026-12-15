import type { FastifyInstance } from 'fastify';
import { NotImplementedError } from '../../domain/errors.js';
import type { PurchasesService } from './purchases.service.js';

/**
 * POST /purchases                          (Idempotency-Key required) -> 201 PurchaseResponse
 * GET  /purchases/:purchaseId              -> PurchaseResponse
 * GET  /purchases/:purchaseId/events       -> status history
 * GET  /customers/:customerId/purchases    -> Page<PurchaseResponse>
 */
export function registerPurchaseRoutes(app: FastifyInstance, service: PurchasesService): void {
  throw new NotImplementedError('registerPurchaseRoutes');
}
