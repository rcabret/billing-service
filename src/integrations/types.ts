/**
 * Upstream API contracts, transcribed from "Billing - e-commerce Interview - API.json".
 * The spec marks no fields as required; we treat them as present and validate at the edge.
 */

export interface UpstreamAddress {
  line1: string;
  line2?: string;
  city: string;
  postalCode: string;
  state: string;
  country: string;
}

/** GET /customers/{customerId} -> 200 */
export interface GetCustomerResponse {
  id: string;
  name: string;
  billingAddress: UpstreamAddress;
  shippingAddress: UpstreamAddress;
  email: string;
  /** Unix epoch millis. */
  createdAt: number;
  /** Unix epoch millis. */
  lastModifiedAt: number;
}

/** GET /products/{productId} -> 200 */
export interface GetProductResponse {
  id: string;
  sku: string;
  name: string;
  description: string;
  /** Price in USD as a float. Convert with usdToCents() before any arithmetic. */
  price: number;
  createdAt: number;
  lastModifiedAt: number;
}

export interface ShipmentLineItem {
  sku: string;
  quantity: number;
}

/** POST /shipments request body */
export interface CreateShipmentRequest {
  shippingAddress: UpstreamAddress;
  products: ShipmentLineItem[];
}

/** POST /shipments -> 200 */
export interface CreateShipmentResponse {
  id: string;
}

/** 4XX / 5XX body for all upstream endpoints. */
export interface UpstreamErrorResponse {
  Message: unknown;
}
