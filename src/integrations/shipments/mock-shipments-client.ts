import { NotImplementedError } from '../../domain/errors.js';
import type { CreateShipmentRequest, CreateShipmentResponse } from '../types.js';
import type { ShipmentsClient } from './shipments-client.js';

export type MockShipmentBehavior = 'succeed' | 'fail-retryable' | 'fail-permanent';

/** Fake shipments API. Behavior is switchable so tests can exercise the failure paths. */
export class MockShipmentsClient implements ShipmentsClient {
  /** Every request received, for test assertions. */
  readonly requests: CreateShipmentRequest[] = [];
  behavior: MockShipmentBehavior = 'succeed';

  async createShipment(request: CreateShipmentRequest): Promise<CreateShipmentResponse> {
    throw new NotImplementedError('MockShipmentsClient.createShipment');
  }
}
