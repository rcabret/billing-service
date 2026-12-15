import type { Db } from '../db/client.js';
import type { PurchaseId } from '../domain/entities.js';
import { NotImplementedError } from '../domain/errors.js';
import type { ShipmentsClient } from '../integrations/shipments/shipments-client.js';
import type { RefundsService } from '../modules/refunds/refunds.service.js';

export interface ShipmentDispatcherOptions {
  maxAttempts: number;
  /** Delay before retry N (exponential backoff). */
  backoffMs: (attempt: number) => number;
  pollIntervalMs: number;
}

/**
 * Drains shipment_jobs (the outbox). For each due job:
 *  - call CreateShipment with the purchase's snapshotted address and sku/quantity
 *  - success: job SUCCEEDED, purchase -> SHIPPED with shipmentId
 *  - retryable failure: attempts++, schedule next_attempt_at
 *  - permanent failure or attempts exhausted: job FAILED, purchase -> SHIPMENT_FAILED,
 *    auto-refund the full amount via RefundsService.refundInTx (actor 'system')
 */
export class ShipmentDispatcher {
  constructor(
    private readonly db: Db,
    private readonly shipments: ShipmentsClient,
    private readonly refunds: RefundsService,
    private readonly options: ShipmentDispatcherOptions,
  ) {}

  /** Try to ship one purchase now. Safe to call inline after a purchase commits. */
  async dispatch(purchaseId: PurchaseId): Promise<void> {
    throw new NotImplementedError('ShipmentDispatcher.dispatch');
  }

  /** Process all due jobs once. Use FOR UPDATE SKIP LOCKED so several instances can run. */
  async processDueJobs(): Promise<number> {
    throw new NotImplementedError('ShipmentDispatcher.processDueJobs');
  }

  start(): void {
    throw new NotImplementedError('ShipmentDispatcher.start');
  }

  async stop(): Promise<void> {
    throw new NotImplementedError('ShipmentDispatcher.stop');
  }
}
