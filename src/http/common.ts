import { z } from 'zod';

/** Every mutating endpoint requires this header so client retries are safe. */
export const IDEMPOTENCY_HEADER = 'idempotency-key';

export const uuidParam = z.string().uuid();

export interface ErrorResponse {
  error: { code: string; message: string };
}

export interface PageQuery {
  limit?: number;
  /** Opaque cursor returned by the previous page. */
  cursor?: string;
}

export const pageQuerySchema: z.ZodType<PageQuery> = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
  cursor: z.string().optional(),
});

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}
