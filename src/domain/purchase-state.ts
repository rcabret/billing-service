import { NotImplementedError } from './errors.js';
import type { Purchase, PurchaseStatus } from './entities.js';
import type { Cents } from './money.js';

/** Allowed status transitions. The single source of truth for the purchase lifecycle. */
export const PURCHASE_TRANSITIONS: Readonly<Record<PurchaseStatus, readonly PurchaseStatus[]>> = {
  PENDING_SHIPMENT: [], // TODO: fill in
  SHIPPED: [], // TODO
  SHIPMENT_FAILED: [], // TODO
  PARTIALLY_REFUNDED: [], // TODO
  REFUNDED: [], // TODO
};

/** Throws if `from -> to` is not in PURCHASE_TRANSITIONS. */
export function assertTransition(from: PurchaseStatus, to: PurchaseStatus): void {
  throw new NotImplementedError('assertTransition');
}

/** Remaining refundable amount for a purchase. */
export function refundableCents(purchase: Purchase): Cents {
  throw new NotImplementedError('refundableCents');
}

/** Status a purchase should move to after a refund of `amount` is applied. */
export function statusAfterRefund(purchase: Purchase, amount: Cents): PurchaseStatus {
  throw new NotImplementedError('statusAfterRefund');
}
