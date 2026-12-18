import { z } from 'zod';

/**
 * POST /purchases/:purchaseId/refunds (Idempotency-Key required)
 * Omit amountCents for a full refund of the remaining refundable amount.
 */
export interface CreateRefundRequest {
  amountCents?: number;
  reason: string;
}

export const createRefundRequestSchema: z.ZodType<CreateRefundRequest> = z.object({
  amountCents: z.number().int().positive().optional(),
  reason: z.string().min(1).max(500),
});

export interface RefundResponse {
  id: string;
  purchaseId: string;
  amountCents: number;
  reason: string;
  initiatedBy: string;
  createdAt: string;
}
