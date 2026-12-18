import type { Request } from 'express';
import type { Initiator } from '../domain/entities.js';
import { NotImplementedError } from '../domain/errors.js';

/**
 * Who is making this request, for the audit trail.
 * Auth is out of scope: read an `x-initiated-by` header, defaulting to 'anonymous'.
 */
export function getInitiatedBy(request: Request): Initiator {
  throw new NotImplementedError('getInitiatedBy');
}
