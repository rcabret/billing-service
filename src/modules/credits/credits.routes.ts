import type { Router } from 'express';
import { NotImplementedError } from '../../domain/errors.js';
import type { CreditsService } from './credits.service.js';

/**
 * POST /customers/:customerId/credits/grants      (Idempotency-Key required)
 * POST /customers/:customerId/credits/deductions  (Idempotency-Key required)
 * GET  /customers/:customerId/credits/balance
 * GET  /customers/:customerId/credits/ledger      (audit history, newest first, ?limit=)
 *
 * Handlers: parse with the contract schemas, call the service, map to response interfaces.
 */
export function creditRoutes(service: CreditsService): Router {
  throw new NotImplementedError('creditRoutes');
}
