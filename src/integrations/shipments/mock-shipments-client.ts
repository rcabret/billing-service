import { randomUUID } from 'node:crypto';
import { UpstreamError } from '../../domain/errors.js';
import type { CreateShipmentRequest, CreateShipmentResponse } from '../types.js';
import type { ShipmentsClient } from './shipments-client.js';

export type MockShipmentBehavior = 'succeed' | 'fail';

/** Fake shipments API. Behavior is switchable so tests can exercise the failure paths. */
export class MockShipmentsClient implements ShipmentsClient {
  /** Every request received, for test assertions. */
  readonly requests: CreateShipmentRequest[] = [];
  behavior: MockShipmentBehavior = 'succeed';

  async createShipment(request: CreateShipmentRequest): Promise<CreateShipmentResponse> {
    this.requests.push(request);
    if (this.behavior === 'fail') {
      throw new UpstreamError('CreateShipment failed', 'shipments');
    }
    return { id: randomUUID() };
  }
}
