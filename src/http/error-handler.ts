import type { FastifyError, FastifyReply, FastifyRequest } from 'fastify';
import { NotImplementedError } from '../domain/errors.js';

/** Map DomainError -> its httpStatus, ZodError -> 400, anything else -> 500 (and log it). */
export function errorHandler(
  error: FastifyError | Error,
  request: FastifyRequest,
  reply: FastifyReply,
): void {
  throw new NotImplementedError('errorHandler');
}
