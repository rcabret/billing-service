import type { Request } from 'express';
import { z } from 'zod';
import { ValidationError } from '../domain/errors.js';

/** Every mutating endpoint requires this header so client retries are safe. */
export const IDEMPOTENCY_HEADER = 'idempotency-key';

/** Read the Idempotency-Key header. Throws ValidationError (400) when it is missing. */
export function requireIdempotencyKey(request: Request): string {
  const key = request.get(IDEMPOTENCY_HEADER)?.trim();
  if (!key) {
    throw new ValidationError(`The ${IDEMPOTENCY_HEADER} header is required`);
  }
  return key;
}

export const uuidParam = z.string().uuid();

export interface ErrorResponse {
  error: { code: string; message: string };
}

/** List endpoints return the newest `limit` rows. No cursor: see README trade-offs. */
export interface ListQuery {
  limit?: number;
}

export const DEFAULT_LIST_LIMIT = 50;

export const listQuerySchema: z.ZodType<ListQuery> = z.object({
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export interface ListResponse<T> {
  items: T[];
}
