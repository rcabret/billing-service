import type { Router } from 'express';
import { NotImplementedError } from '../../domain/errors.js';
import type { PurchasesService } from './purchases.service.js';

/**
 * POST /purchases                          (Idempotency-Key required) -> 201 PurchaseResponse
 * GET  /purchases/:purchaseId              -> PurchaseResponse
 * GET  /purchases/:purchaseId/events       -> status history
 * GET  /customers/:customerId/purchases    -> ListResponse<PurchaseResponse>, newest first
 */
export function purchaseRoutes(service: PurchasesService): Router {
  throw new NotImplementedError('purchaseRoutes');
}
