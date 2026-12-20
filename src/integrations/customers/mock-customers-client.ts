import type { GetCustomerResponse } from '../types.js';
import type { CustomersClient } from './customers-client.js';

/** Stand-in for the Customers API (owned by another team): serves the customers it is given. */
export class MockCustomersClient implements CustomersClient {
  constructor(private readonly customers: Map<string, GetCustomerResponse> = new Map()) {}

  async getCustomer(customerId: string): Promise<GetCustomerResponse | null> {
    return this.customers.get(customerId) ?? null;
  }
}
