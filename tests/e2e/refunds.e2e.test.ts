import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ErrorResponse, ListResponse } from '../../src/http/common.js';
import type { CreditBalanceResponse } from '../../src/modules/credits/credits.contracts.js';
import type { PurchaseResponse } from '../../src/modules/purchases/purchases.contracts.js';
import type { RefundResponse } from '../../src/modules/refunds/refunds.contracts.js';
import { createTestContext, type ApiResponse, type TestContext } from '../support/test-app.js';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.close();
});

/** A shipped $19.99 purchase by a customer who started with $50 of credit. */
async function shippedPurchase(): Promise<PurchaseResponse> {
  const customerId = ctx.newCustomer();
  await ctx.grant(customerId, 5000);
  const { body } = await ctx.request<PurchaseResponse>('POST', '/purchases', {
    body: { customerId, productId: ctx.newProduct(), quantity: 1 },
    headers: { 'idempotency-key': randomUUID() },
  });
  return body;
}

function refund<T>(
  purchaseId: string,
  amountCents?: number,
  idempotencyKey: string = randomUUID(),
): Promise<ApiResponse<T>> {
  return ctx.request<T>('POST', `/purchases/${purchaseId}/refunds`, {
    body: { amountCents, reason: 'damaged' },
    headers: { 'idempotency-key': idempotencyKey, 'x-initiated-by': 'rep-1' },
  });
}

async function purchase(id: string): Promise<PurchaseResponse> {
  return (await ctx.request<PurchaseResponse>('GET', `/purchases/${id}`)).body;
}

async function balanceOf(customerId: string): Promise<number> {
  const { body } = await ctx.request<CreditBalanceResponse>(
    'GET',
    `/customers/${customerId}/credits/balance`,
  );
  return body.balanceCents;
}

describe('refunds API', () => {
  it('full refund credits the customer and marks the purchase REFUNDED', async () => {
    const bought = await shippedPurchase();

    const { status, body } = await refund<RefundResponse>(bought.id);

    expect(status).toBe(201);
    expect(body).toMatchObject({ amountCents: 1999, reason: 'damaged', initiatedBy: 'rep-1' });
    expect(await purchase(bought.id)).toMatchObject({ status: 'REFUNDED', refundedCents: 1999 });
    expect(await balanceOf(bought.customerId)).toBe(5000);
  });

  it('partial refunds accumulate and cannot exceed the purchase total', async () => {
    const bought = await shippedPurchase();

    await refund(bought.id, 500);
    await refund(bought.id, 1000);
    const tooMuch = await refund<ErrorResponse>(bought.id, 600);

    expect(tooMuch.status).toBe(409);
    expect(tooMuch.body.error.code).toBe('REFUND_EXCEEDS_PURCHASE');
    expect(await purchase(bought.id)).toMatchObject({
      status: 'PARTIALLY_REFUNDED',
      refundedCents: 1500,
    });

    const { body } = await ctx.request<ListResponse<RefundResponse>>(
      'GET',
      `/purchases/${bought.id}/refunds`,
    );
    expect(body.items.map((r) => r.amountCents)).toEqual([500, 1000]);
  });

  it('repeating a refund with the same Idempotency-Key does not double-refund', async () => {
    const bought = await shippedPurchase();
    const key = randomUUID();

    const first = await refund<RefundResponse>(bought.id, 500, key);
    const second = await refund<RefundResponse>(bought.id, 500, key);

    expect(second.body.id).toBe(first.body.id);
    expect(await balanceOf(bought.customerId)).toBe(5000 - 1999 + 500);
  });

  it('reusing an Idempotency-Key for a different amount returns 409', async () => {
    const bought = await shippedPurchase();
    const key = randomUUID();
    await refund(bought.id, 500, key);

    const { status, body } = await refund<ErrorResponse>(bought.id, 700, key);

    expect(status).toBe(409);
    expect(body.error.code).toBe('IDEMPOTENCY_CONFLICT');
    expect(await balanceOf(bought.customerId)).toBe(5000 - 1999 + 500);
  });

  it('requires an Idempotency-Key header and refunds nothing without it', async () => {
    const bought = await shippedPurchase();

    const { status, body } = await ctx.request<ErrorResponse>(
      'POST',
      `/purchases/${bought.id}/refunds`,
      { body: { amountCents: 500, reason: 'damaged' } },
    );

    expect(status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(await balanceOf(bought.customerId)).toBe(5000 - 1999);
  });

  it('returns 404 for an unknown purchase', async () => {
    const { status } = await refund<ErrorResponse>(randomUUID());

    expect(status).toBe(404);
  });
});
