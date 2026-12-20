import { describe, expect, it } from 'vitest';
import { PurchaseStatus, type Purchase } from '../../src/domain/entities.js';
import { InvalidTransitionError } from '../../src/domain/errors.js';
import { cents } from '../../src/domain/money.js';
import {
  assertTransition,
  refundableCents,
  statusAfterRefund,
} from '../../src/domain/purchase-state.js';

function purchase(totalCents: number, refundedCents: number, status: PurchaseStatus): Purchase {
  return {
    id: 'p1',
    customerId: 'c1',
    productId: 'prod1',
    productSku: 'WIDGET-001',
    productName: 'Widget',
    unitPriceCents: cents(totalCents),
    quantity: 1,
    totalCents: cents(totalCents),
    refundedCents: cents(refundedCents),
    status,
    shippingAddress: {
      line1: '1 Main St',
      city: 'Springfield',
      postalCode: '12345',
      state: 'CA',
      country: 'US',
    },
    shipmentId: null,
    initiatedBy: 'rep-1',
    idempotencyKey: 'key-1',
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

describe('purchase state machine', () => {
  it('allows PENDING_SHIPMENT -> SHIPPED', () => {
    expect(() =>
      assertTransition(PurchaseStatus.PendingShipment, PurchaseStatus.Shipped),
    ).not.toThrow();
  });

  it('rejects REFUNDED -> SHIPPED', () => {
    expect(() => assertTransition(PurchaseStatus.Refunded, PurchaseStatus.Shipped)).toThrow(
      InvalidTransitionError,
    );
  });

  it('rejects refunding a purchase that is still PENDING_SHIPMENT', () => {
    expect(() => assertTransition(PurchaseStatus.PendingShipment, PurchaseStatus.Refunded)).toThrow(
      InvalidTransitionError,
    );
  });

  it('allows a failed shipment to be refunded', () => {
    expect(() =>
      assertTransition(PurchaseStatus.ShipmentFailed, PurchaseStatus.Refunded),
    ).not.toThrow();
  });

  it('moves to PARTIALLY_REFUNDED then REFUNDED as refunds accumulate', () => {
    const shipped = purchase(1000, 0, PurchaseStatus.Shipped);
    expect(statusAfterRefund(shipped, cents(300))).toBe(PurchaseStatus.PartiallyRefunded);

    const partly = purchase(1000, 300, PurchaseStatus.PartiallyRefunded);
    expect(statusAfterRefund(partly, cents(200))).toBe(PurchaseStatus.PartiallyRefunded);

    const almost = purchase(1000, 500, PurchaseStatus.PartiallyRefunded);
    expect(statusAfterRefund(almost, cents(500))).toBe(PurchaseStatus.Refunded);
  });

  it('computes the remaining refundable amount', () => {
    expect(refundableCents(purchase(1000, 0, PurchaseStatus.Shipped))).toBe(1000);
    expect(refundableCents(purchase(1000, 300, PurchaseStatus.PartiallyRefunded))).toBe(700);
    expect(refundableCents(purchase(1000, 1000, PurchaseStatus.Refunded))).toBe(0);
  });
});
