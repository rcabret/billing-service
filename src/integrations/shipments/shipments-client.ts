import type { CreateShipmentRequest, CreateShipmentResponse } from '../types.js';

export interface ShipmentsClient {
  /** Throws UpstreamError on any failure. */
  createShipment(request: CreateShipmentRequest): Promise<CreateShipmentResponse>;
}
