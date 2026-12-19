import type { Request } from 'express';
import type { Initiator } from '../domain/entities.js';

export const INITIATED_BY_HEADER = 'x-initiated-by';

/**
 * Who is making this request, for the audit trail.
 * Auth is out of scope: read an `x-initiated-by` header, defaulting to 'anonymous'.
 */
export function getInitiatedBy(request: Request): Initiator {
  return request.get(INITIATED_BY_HEADER)?.trim() || 'anonymous';
}
