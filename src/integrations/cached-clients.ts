import { NotImplementedError } from '../domain/errors.js';
import type { CustomersClient } from './customers/customers-client.js';
import type { ProductsClient } from './products/products-client.js';
import type { GetCustomerResponse, GetProductResponse } from './types.js';

/**
 * BONUS: read-through TTL cache decorators.
 * Accuracy rule: use cached data for reads/listing only. The purchase flow must read
 * the price and shipping address fresh (or validate lastModifiedAt) before charging.
 */
export class CachedProductsClient implements ProductsClient {
  constructor(
    private readonly inner: ProductsClient,
    private readonly ttlMs: number,
  ) {}

  async getProduct(productId: string): Promise<GetProductResponse | null> {
    throw new NotImplementedError('CachedProductsClient.getProduct');
  }
}

export class CachedCustomersClient implements CustomersClient {
  constructor(
    private readonly inner: CustomersClient,
    private readonly ttlMs: number,
  ) {}

  async getCustomer(customerId: string): Promise<GetCustomerResponse | null> {
    throw new NotImplementedError('CachedCustomersClient.getCustomer');
  }
}
