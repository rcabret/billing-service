import type { FastifyRequest } from 'fastify';
import type { Actor } from '../domain/entities.js';
import { NotImplementedError } from '../domain/errors.js';

/**
 * Who is making this request, for the audit trail.
 * Auth is out of scope: read an `x-actor` header, defaulting to 'anonymous'.
 */
export function getActor(request: FastifyRequest): Actor {
  throw new NotImplementedError('getActor');
}
