import { NotImplementedError } from '../../domain/errors.js';
import type { GetCustomerResponse } from '../types.js';
import type { CustomersClient } from './customers-client.js';

/** In-memory fake with seed data. Lets tests mutate a customer to simulate upstream changes. */
export class MockCustomersClient implements CustomersClient {
  constructor(private readonly customers: Map<string, GetCustomerResponse> = new Map()) {}

  async getCustomer(customerId: string): Promise<GetCustomerResponse | null> {
    throw new NotImplementedError('MockCustomersClient.getCustomer');
  }

  /** Test helper: add or replace a customer. */
  upsert(customer: GetCustomerResponse): void {
    throw new NotImplementedError('MockCustomersClient.upsert');
  }
}
