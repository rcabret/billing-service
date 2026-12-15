import { NotImplementedError } from '../../domain/errors.js';
import type { GetProductResponse } from '../types.js';
import type { ProductsClient } from './products-client.js';

/** In-memory fake with seed data. Lets tests change a price to simulate upstream changes. */
export class MockProductsClient implements ProductsClient {
  constructor(private readonly products: Map<string, GetProductResponse> = new Map()) {}

  async getProduct(productId: string): Promise<GetProductResponse | null> {
    throw new NotImplementedError('MockProductsClient.getProduct');
  }

  /** Test helper: add or replace a product. */
  upsert(product: GetProductResponse): void {
    throw new NotImplementedError('MockProductsClient.upsert');
  }
}
