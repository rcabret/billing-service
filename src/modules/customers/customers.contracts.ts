import type { AddressResponse } from '../purchases/purchases.contracts.js';

/** GET /customers/:customerId */
export interface CustomerResponse {
  id: string;
  name: string;
  email: string;
  shippingAddress: AddressResponse;
}
