import { z } from 'zod';

/** POST /purchases (Idempotency-Key required) */
export interface CreatePurchaseRequest {
  customerId: string;
  productId: string;
  quantity: number;
}

export const createPurchaseRequestSchema: z.ZodType<CreatePurchaseRequest> = z.object({
  customerId: z.string().uuid(),
  productId: z.string().uuid(),
  quantity: z.number().int().positive().max(1000),
});

export interface AddressResponse {
  line1: string;
  line2?: string;
  city: string;
  postalCode: string;
  state: string;
  country: string;
}

/** GET /purchases/:purchaseId, items of GET /customers/:customerId/purchases, POST /purchases */
export interface PurchaseResponse {
  id: string;
  customerId: string;
  productId: string;
  productSku: string;
  productName: string;
  unitPriceCents: number;
  quantity: number;
  totalCents: number;
  refundedCents: number;
  status: string;
  shippingAddress: AddressResponse;
  shipmentId: string | null;
  initiatedBy: string;
  createdAt: string;
  updatedAt: string;
}

/** One row of GET /purchases/:purchaseId/events (oldest first). */
export interface PurchaseEventResponse {
  fromStatus: string | null;
  toStatus: string;
  detail: Record<string, unknown> | null;
  createdAt: string;
}
