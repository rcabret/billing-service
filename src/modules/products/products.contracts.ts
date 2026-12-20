/** GET /products/:productId. The upstream USD float price is returned as integer cents. */
export interface ProductResponse {
  id: string;
  sku: string;
  name: string;
  description: string;
  priceCents: number;
}
