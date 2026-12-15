import type { CreateShipmentRequest, CreateShipmentResponse } from '../types.js';

export interface ShipmentsClient {
  /**
   * Throws UpstreamError (retryable for 5XX / network, non-retryable for 4XX).
   * The upstream API has no idempotency key, so a retry after a timeout may double-ship:
   * document this trade-off in the README.
   */
  createShipment(request: CreateShipmentRequest): Promise<CreateShipmentResponse>;
}
