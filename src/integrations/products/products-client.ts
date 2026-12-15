import type { GetProductResponse } from '../types.js';

export interface ProductsClient {
  /** Returns null on 404. Throws UpstreamError on other failures. */
  getProduct(productId: string): Promise<GetProductResponse | null>;
}
