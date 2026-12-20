import type { TtlCache } from '../ttl-cache.js';
import type { GetCustomerResponse } from '../types.js';
import type { CustomersClient } from './customers-client.js';

/**
 * A CustomersClient that remembers found customers for the cache's TTL. Not-found results
 * aren't cached, so a customer created upstream is visible on the next call.
 * Only for reads where a slightly stale customer is fine; purchases use the direct client.
 */
export class CachingCustomersClient implements CustomersClient {
  constructor(
    private readonly upstream: CustomersClient,
    private readonly cache: TtlCache<string, GetCustomerResponse>,
  ) {}

  async getCustomer(customerId: string): Promise<GetCustomerResponse | null> {
    const cached = this.cache.get(customerId);
    if (cached) return cached;

    const customer = await this.upstream.getCustomer(customerId);
    if (customer) this.cache.set(customerId, customer);
    return customer;
  }
}
