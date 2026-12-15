import type { NextFunction, Request, Response } from 'express';
import { NotImplementedError } from '../domain/errors.js';

/**
 * Express error middleware (registered last in app.ts; the 4 arguments mark it as one).
 * Map DomainError -> its httpStatus, ZodError -> 400, anything else -> 500 (and log it).
 */
export function errorHandler(
  error: unknown,
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  throw new NotImplementedError('errorHandler');
}
