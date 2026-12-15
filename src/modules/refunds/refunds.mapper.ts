import type { Refund } from '../../domain/entities.js';
import { NotImplementedError } from '../../domain/errors.js';
import type { RefundResponse } from './refunds.contracts.js';

export function toRefundResponse(refund: Refund): RefundResponse {
  throw new NotImplementedError('toRefundResponse');
}
