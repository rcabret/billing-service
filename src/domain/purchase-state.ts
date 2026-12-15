import { PurchaseStatus, type Purchase } from './entities.js';
import { InvalidTransitionError } from './errors.js';
import { cents, type Cents } from './money.js';

/** Allowed status transitions. The single source of truth for the purchase lifecycle. */
export const PURCHASE_TRANSITIONS: Readonly<Record<PurchaseStatus, readonly PurchaseStatus[]>> = {
  PENDING_SHIPMENT: [PurchaseStatus.Shipped, PurchaseStatus.ShipmentFailed],
  SHIPPED: [PurchaseStatus.PartiallyRefunded, PurchaseStatus.Refunded],
  // A failed shipment is always refunded in full automatically.
  SHIPMENT_FAILED: [PurchaseStatus.Refunded],
  PARTIALLY_REFUNDED: [PurchaseStatus.PartiallyRefunded, PurchaseStatus.Refunded],
  REFUNDED: [],
};

/** Throws if `from -> to` is not in PURCHASE_TRANSITIONS. */
export function assertTransition(from: PurchaseStatus, to: PurchaseStatus): void {
  if (!PURCHASE_TRANSITIONS[from].includes(to)) {
    throw new InvalidTransitionError(`Purchase cannot move from ${from} to ${to}`);
  }
}

/** Remaining refundable amount for a purchase. */
export function refundableCents(purchase: Purchase): Cents {
  return cents(purchase.totalCents - purchase.refundedCents);
}

/** Status a purchase should move to after a refund of `amount` is applied. */
export function statusAfterRefund(purchase: Purchase, amount: Cents): PurchaseStatus {
  return amount === refundableCents(purchase)
    ? PurchaseStatus.Refunded
    : PurchaseStatus.PartiallyRefunded;
}
