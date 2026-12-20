import type { ProductId } from '../../domain/entities.js';
import { NotFoundError } from '../../domain/errors.js';
import { usdToCents, type Cents } from '../../domain/money.js';
import type { ProductsClient } from '../../integrations/products/products-client.js';

export interface Product {
  id: ProductId;
  sku: string;
  name: string;
  description: string;
  priceCents: Cents;
}

/** Read-only view of the upstream Products API (owned by another team; nothing is stored). */
export class ProductsService {
  constructor(private readonly products: ProductsClient) {}

  /** The current upstream price, converted to cents once, here at the edge. */
  async getProduct(productId: ProductId): Promise<Product> {
    const product = await this.products.getProduct(productId);
    if (!product) throw new NotFoundError(`Product ${productId} not found`);
    return {
      id: product.id,
      sku: product.sku,
      name: product.name,
      description: product.description,
      priceCents: usdToCents(product.price),
    };
  }
}
