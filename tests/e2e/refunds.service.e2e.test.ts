import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import type { Purchase } from '../../src/domain/entities.js';
import { NotFoundError, RefundExceedsPurchaseError } from '../../src/domain/errors.js';
import { cents } from '../../src/domain/money.js';
import type { CreateRefundInput } from '../../src/modules/refunds/refunds.service.js';
import { createServices } from '../support/services.js';

const { db, credits, purchases, refunds, newCustomer, newProduct } = createServices();

afterAll(async () => {
  await db.destroy();
});

/** A shipped $19.99 purchase by a customer who started with $50 of credit. */
async function shippedPurchase(): Promise<Purchase> {
  const customerId = await newCustomer(5000);
  return purchases.createPurchase({
    customerId,
    productId: newProduct(),
    quantity: 1,
    initiatedBy: 'customer',
    idempotencyKey: randomUUID(),
  });
}

function refund(purchaseId: string, amount?: number): CreateRefundInput {
  return {
    purchaseId,
    amountCents: amount === undefined ? undefined : cents(amount),
    reason: 'damaged',
    initiatedBy: 'rep-1',
    idempotencyKey: randomUUID(),
  };
}

describe('RefundsService', () => {
  it('full refund credits the customer and marks the purchase REFUNDED', async () => {
    const bought = await shippedPurchase();

    const created = await refunds.createRefund(refund(bought.id));

    expect(created.amountCents).toBe(1999);
    expect(await purchases.getPurchase(bought.id)).toMatchObject({
      status: 'REFUNDED',
      refundedCents: 1999,
    });
    expect((await credits.getBalance(bought.customerId)).balanceCents).toBe(5000);
    const [entry] = await credits.listLedger(bought.customerId, { limit: 1 });
    expect(entry).toMatchObject({ type: 'REFUND', amountCents: 1999, refundId: created.id });
  });

  it('partial refunds accumulate and cannot exceed the purchase total', async () => {
    const bought = await shippedPurchase();

    await refunds.createRefund(refund(bought.id, 500));
    await refunds.createRefund(refund(bought.id, 1000));
    expect(await purchases.getPurchase(bought.id)).toMatchObject({
      status: 'PARTIALLY_REFUNDED',
      refundedCents: 1500,
    });

    await expect(refunds.createRefund(refund(bought.id, 600))).rejects.toThrow(
      RefundExceedsPurchaseError,
    );

    // Omitting the amount refunds whatever is left.
    const rest = await refunds.createRefund(refund(bought.id));
    expect(rest.amountCents).toBe(499);
    expect((await purchases.getPurchase(bought.id)).status).toBe('REFUNDED');
    expect(await refunds.listRefunds(bought.id)).toHaveLength(3);

    await expect(refunds.createRefund(refund(bought.id))).rejects.toThrow(
      RefundExceedsPurchaseError,
    );
  });

  it('keeps the balance equal to the ledger after a purchase and a partial refund', async () => {
    const bought = await shippedPurchase();
    await refunds.createRefund(refund(bought.id, 700));

    expect(await credits.verifyBalance(bought.customerId)).toMatchObject({
      balanceCents: 5000 - 1999 + 700,
      ledgerSumCents: 5000 - 1999 + 700,
      matches: true,
    });
  });

  it('repeating a refund with the same idempotency key does not double-refund', async () => {
    const bought = await shippedPurchase();
    const input = refund(bought.id, 500);

    const first = await refunds.createRefund(input);
    const second = await refunds.createRefund(input);

    expect(second.id).toBe(first.id);
    expect((await credits.getBalance(bought.customerId)).balanceCents).toBe(5000 - 1999 + 500);
  });

  it('concurrent refunds never exceed the purchase total', async () => {
    const bought = await shippedPurchase();

    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () => refunds.createRefund(refund(bought.id, 500))),
    );

    // 1999 covers exactly three refunds of 500; the other two must be rejected.
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3);
    expect((await purchases.getPurchase(bought.id)).refundedCents).toBe(1500);
  });

  it('rejects refunds of unknown purchases', async () => {
    await expect(refunds.createRefund(refund(randomUUID()))).rejects.toThrow(NotFoundError);
    await expect(refunds.listRefunds(randomUUID())).rejects.toThrow(NotFoundError);
  });
});
