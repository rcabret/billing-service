import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { DomainError } from '../domain/errors.js';
import type { ErrorResponse } from './common.js';

/** Postgres error code for a unique constraint violation. */
const UNIQUE_VIOLATION = '23505';

/**
 * Express error middleware (registered last in app.ts; the 4 arguments mark it as one).
 * Map DomainError -> its httpStatus, ZodError -> 400, anything else -> 500 (and log it).
 */
export function errorHandler(
  error: unknown,
  _request: Request,
  response: Response<ErrorResponse>,
  _next: NextFunction,
): void {
  if (error instanceof DomainError) {
    sendError(response, error.httpStatus, error.code, error.message);
  } else if (error instanceof ZodError) {
    const message = error.issues.map((i) => `${i.path.join('.') || 'value'}: ${i.message}`);
    sendError(response, 400, 'VALIDATION_ERROR', message.join('; '));
  } else if (error instanceof SyntaxError && 'body' in error) {
    // express.json() throws this for a malformed request body.
    sendError(response, 400, 'INVALID_JSON', 'Request body is not valid JSON');
  } else if (isUniqueViolation(error)) {
    // Two requests with the same new Idempotency-Key raced past the "already used?" check.
    sendError(response, 409, 'IDEMPOTENCY_CONFLICT', 'This Idempotency-Key is already in use');
  } else {
    console.error(error);
    sendError(response, 500, 'INTERNAL_ERROR', 'Internal server error');
  }
}

function sendError(
  response: Response<ErrorResponse>,
  status: number,
  code: string,
  message: string,
): void {
  response.status(status).json({ error: { code, message } });
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    error.code === UNIQUE_VIOLATION
  );
}
