import type { Purchase } from '../../domain/entities.js';
import { NotImplementedError } from '../../domain/errors.js';
import type { PurchaseResponse } from './purchases.contracts.js';

export function toPurchaseResponse(purchase: Purchase): PurchaseResponse {
  throw new NotImplementedError('toPurchaseResponse');
}
