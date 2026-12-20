import type { GetProductResponse } from '../types.js';
import type { ProductsClient } from './products-client.js';

/** Stand-in for the Products API (owned by another team): serves the products it is given. */
export class MockProductsClient implements ProductsClient {
  constructor(private readonly products: Map<string, GetProductResponse> = new Map()) {}

  async getProduct(productId: string): Promise<GetProductResponse | null> {
    return this.products.get(productId) ?? null;
  }
}
