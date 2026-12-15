import type { FastifyInstance } from 'fastify';
import { NotImplementedError } from '../../domain/errors.js';
import type { CreditsService } from './credits.service.js';

/**
 * POST /customers/:customerId/credits/grants      (Idempotency-Key required)
 * POST /customers/:customerId/credits/deductions  (Idempotency-Key required)
 * GET  /customers/:customerId/credits/balance
 * GET  /customers/:customerId/credits/ledger      (audit history, paginated)
 *
 * Handlers: parse with the contract schemas, call the service, map to response interfaces.
 */
export function registerCreditRoutes(app: FastifyInstance, service: CreditsService): void {
  throw new NotImplementedError('registerCreditRoutes');
}
