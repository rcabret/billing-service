import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ErrorResponse, ListResponse } from '../../src/http/common.js';
import type { CreditBalanceResponse } from '../../src/modules/credits/credits.contracts.js';
import type { ProductResponse } from '../../src/modules/products/products.contracts.js';
import type {
  PurchaseEventResponse,
  PurchaseResponse,
} from '../../src/modules/purchases/purchases.contracts.js';
import { widgetProduct } from '../support/fixtures.js';
import { createTestContext, type ApiResponse, type TestContext } from '../support/test-app.js';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.close();
});

function buy<T>(
  customerId: string,
  productId: string,
  quantity = 1,
  idempotencyKey: string = randomUUID(),
): Promise<ApiResponse<T>> {
  return ctx.request<T>('POST', '/purchases', {
    body: { customerId, productId, quantity },
    headers: { 'idempotency-key': idempotencyKey, 'x-initiated-by': 'customer' },
  });
}

async function balanceOf(customerId: string): Promise<number> {
  const { body } = await ctx.request<CreditBalanceResponse>(
    'GET',
    `/customers/${customerId}/credits/balance`,
  );
  return body.balanceCents;
}

async function purchasesOf(customerId: string, limit?: number): Promise<PurchaseResponse[]> {
  const query = limit === undefined ? '' : `?limit=${limit}`;
  const { body } = await ctx.request<ListResponse<PurchaseResponse>>(
    'GET',
    `/customers/${customerId}/purchases${query}`,
  );
  return body.items;
}

async function eventsOf(purchaseId: string): Promise<string[][]> {
  const { body } = await ctx.request<ListResponse<PurchaseEventResponse>>(
    'GET',
    `/purchases/${purchaseId}/events`,
  );
  return body.items.map((e) => [e.fromStatus ?? 'null', e.toStatus]);
}

describe('purchases API', () => {
  it('purchase debits credit, ships, and returns SHIPPED', async () => {
    const customerId = ctx.newCustomer();
    await ctx.grant(customerId, 5000);

    const { status, body } = await buy<PurchaseResponse>(customerId, ctx.newProduct(), 2);

    expect(status).toBe(201);
    expect(body).toMatchObject({
      status: 'SHIPPED',
      unitPriceCents: 1999,
      totalCents: 3998,
      initiatedBy: 'customer',
    });
    expect(body.shipmentId).not.toBeNull();
    expect(body).not.toHaveProperty('idempotencyKey');
    expect(await balanceOf(customerId)).toBe(1002);

    const fetched = await ctx.request<PurchaseResponse>('GET', `/purchases/${body.id}`);
    expect(fetched.body).toEqual(body);
  });

  it('purchase with insufficient credit returns 409 and creates nothing', async () => {
    const customerId = ctx.newCustomer();
    await ctx.grant(customerId, 1000);

    const { status, body } = await buy<ErrorResponse>(customerId, ctx.newProduct());

    expect(status).toBe(409);
    expect(body.error.code).toBe('INSUFFICIENT_CREDIT');
    expect(await purchasesOf(customerId)).toEqual([]);
    expect(await balanceOf(customerId)).toBe(1000);
  });

  it('shipment failure marks SHIPMENT_FAILED and auto-refunds the full amount', async () => {
    const customerId = ctx.newCustomer();
    await ctx.grant(customerId, 5000);

    ctx.shipments.behavior = 'fail';
    const { status, body } = await buy<PurchaseResponse>(customerId, ctx.newProduct()).finally(
      () => {
        ctx.shipments.behavior = 'succeed';
      },
    );

    // The purchase exists and is on record, so it is still 201; the status tells what happened.
    expect(status).toBe(201);
    expect(body).toMatchObject({ status: 'REFUNDED', refundedCents: 1999, shipmentId: null });
    expect(await balanceOf(customerId)).toBe(5000);
    expect(await eventsOf(body.id)).toEqual([
      ['null', 'PENDING_SHIPMENT'],
      ['PENDING_SHIPMENT', 'SHIPMENT_FAILED'],
      ['SHIPMENT_FAILED', 'REFUNDED'],
    ]);
  });

  it('repeating a purchase with the same Idempotency-Key does not double-charge', async () => {
    const customerId = ctx.newCustomer();
    await ctx.grant(customerId, 5000);
    const productId = ctx.newProduct();
    const key = randomUUID();

    const first = await buy<PurchaseResponse>(customerId, productId, 1, key);
    const second = await buy<PurchaseResponse>(customerId, productId, 1, key);

    expect(second.body.id).toBe(first.body.id);
    expect(await balanceOf(customerId)).toBe(5000 - 1999);
    expect(await purchasesOf(customerId)).toHaveLength(1);
  });

  it('reusing an Idempotency-Key for a different purchase returns 409', async () => {
    const customerId = ctx.newCustomer();
    await ctx.grant(customerId, 5000);
    const productId = ctx.newProduct();
    const key = randomUUID();
    await buy(customerId, productId, 1, key);

    const { status, body } = await buy<ErrorResponse>(customerId, productId, 2, key);

    expect(status).toBe(409);
    expect(body.error.code).toBe('IDEMPOTENCY_CONFLICT');
    expect(await balanceOf(customerId)).toBe(5000 - 1999);
    expect(await purchasesOf(customerId)).toHaveLength(1);
  });

  it('requires an Idempotency-Key header and charges nothing without it', async () => {
    const customerId = ctx.newCustomer();
    await ctx.grant(customerId, 5000);

    const { status, body } = await ctx.request<ErrorResponse>('POST', '/purchases', {
      body: { customerId, productId: ctx.newProduct(), quantity: 1 },
    });

    expect(status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
    expect(await balanceOf(customerId)).toBe(5000);
    expect(await purchasesOf(customerId)).toHaveLength(0);
  });

  it('lists purchases of a customer newest first, capped by limit', async () => {
    const customerId = ctx.newCustomer();
    await ctx.grant(customerId, 10_000);
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      ids.push((await buy<PurchaseResponse>(customerId, ctx.newProduct())).body.id);
    }

    const listed = await purchasesOf(customerId, 2);

    expect(listed.map((p) => p.id)).toEqual([ids[2], ids[1]]);
  });

  it('lists purchases of all customers newest first, capped by limit', async () => {
    const alice = ctx.newCustomer();
    const bob = ctx.newCustomer();
    await ctx.grant(alice, 5000);
    await ctx.grant(bob, 5000);
    const first = (await buy<PurchaseResponse>(alice, ctx.newProduct())).body;
    const second = (await buy<PurchaseResponse>(bob, ctx.newProduct())).body;

    // Other test files create purchases in parallel, so check order and membership, not exact rows.
    const { status, body } = await ctx.request<ListResponse<PurchaseResponse>>(
      'GET',
      '/purchases?limit=100',
    );
    expect(status).toBe(200);
    const ids = body.items.map((p) => p.id);
    expect(ids).toContain(first.id);
    expect(ids).toContain(second.id);
    expect(ids.indexOf(second.id)).toBeLessThan(ids.indexOf(first.id));
    const times = body.items.map((p) => p.createdAt);
    expect(times).toEqual([...times].sort().reverse());

    const limited = await ctx.request<ListResponse<PurchaseResponse>>('GET', '/purchases?limit=1');
    expect(limited.body.items).toHaveLength(1);
  });

  it('charges the current price even while the product lookup is cached', async () => {
    const customerId = ctx.newCustomer();
    await ctx.grant(customerId, 10_000);
    const productId = ctx.newProduct();

    // The lookup caches the product at $19.99, then the Products team raises the price.
    await ctx.request<ProductResponse>('GET', `/products/${productId}`);
    ctx.upstreamProducts.set(productId, {
      ...widgetProduct,
      id: productId,
      sku: `SKU-${productId}`,
      price: 25,
    });

    const lookup = await ctx.request<ProductResponse>('GET', `/products/${productId}`);
    expect(lookup.body.priceCents).toBe(1999);

    const { status, body } = await buy<PurchaseResponse>(customerId, productId);
    expect(status).toBe(201);
    expect(body.unitPriceCents).toBe(2500);
  });

  it('returns 404 for an unknown purchase or product', async () => {
    const customerId = ctx.newCustomer();
    await ctx.grant(customerId, 5000);

    const unknownPurchase = await ctx.request<ErrorResponse>('GET', `/purchases/${randomUUID()}`);
    const unknownProduct = await buy<ErrorResponse>(customerId, randomUUID());

    expect(unknownPurchase.status).toBe(404);
    expect(unknownProduct.status).toBe(404);
  });
});
