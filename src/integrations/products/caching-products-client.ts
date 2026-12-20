import type { TtlCache } from '../ttl-cache.js';
import type { GetProductResponse } from '../types.js';
import type { ProductsClient } from './products-client.js';

/**
 * A ProductsClient that remembers found products for the cache's TTL. Not-found results
 * aren't cached, so a product created upstream is visible on the next call.
 * Only for reads like the price preview; purchases use the direct client, so the price
 * charged is always current.
 */
export class CachingProductsClient implements ProductsClient {
  constructor(
    private readonly upstream: ProductsClient,
    private readonly cache: TtlCache<string, GetProductResponse>,
  ) {}

  async getProduct(productId: string): Promise<GetProductResponse | null> {
    const cached = this.cache.get(productId);
    if (cached) return cached;

    const product = await this.upstream.getProduct(productId);
    if (product) this.cache.set(productId, product);
    return product;
  }
}
