import type { GetCustomerResponse } from '../types.js';

export interface CustomersClient {
  /** Returns null on 404. Throws UpstreamError on other failures. */
  getCustomer(customerId: string): Promise<GetCustomerResponse | null>;
}
