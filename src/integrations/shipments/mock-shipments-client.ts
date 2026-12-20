import { randomUUID } from 'node:crypto';
import { UpstreamError } from '../../domain/errors.js';
import type { CreateShipmentRequest, CreateShipmentResponse } from '../types.js';
import type { ShipmentsClient } from './shipments-client.js';

export type MockShipmentBehavior = 'succeed' | 'fail';

/**
 * Stand-in for the Shipments API (owned by another team). Setting `behavior` to 'fail'
 * (MOCK_SHIPMENTS=fail) makes every call fail, to show the failure path.
 */
export class MockShipmentsClient implements ShipmentsClient {
  behavior: MockShipmentBehavior = 'succeed';

  async createShipment(_request: CreateShipmentRequest): Promise<CreateShipmentResponse> {
    if (this.behavior === 'fail') {
      throw new UpstreamError('CreateShipment failed', 'shipments');
    }
    return { id: randomUUID() };
  }
}
