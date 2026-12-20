import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ErrorResponse } from '../../src/http/common.js';
import type { CustomerResponse } from '../../src/modules/customers/customers.contracts.js';
import type { ProductResponse } from '../../src/modules/products/products.contracts.js';
import { aliceCustomer } from '../support/fixtures.js';
import { createTestContext, type TestContext } from '../support/test-app.js';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.close();
});

describe('customer and product lookups', () => {
  it('returns a customer from the upstream API', async () => {
    const customerId = ctx.newCustomer();

    const { status, body } = await ctx.request<CustomerResponse>('GET', `/customers/${customerId}`);

    expect(status).toBe(200);
    expect(body).toEqual({
      id: customerId,
      name: aliceCustomer.name,
      email: aliceCustomer.email,
      shippingAddress: aliceCustomer.shippingAddress,
    });
  });

  it('returns a product with its price in cents', async () => {
    const productId = ctx.newProduct();

    const { status, body } = await ctx.request<ProductResponse>('GET', `/products/${productId}`);

    expect(status).toBe(200);
    expect(body).toMatchObject({ id: productId, sku: `SKU-${productId}`, priceCents: 1999 });
  });

  it('returns 404 for unknown customers and products', async () => {
    const customer = await ctx.request<ErrorResponse>('GET', `/customers/${randomUUID()}`);
    const product = await ctx.request<ErrorResponse>('GET', `/products/${randomUUID()}`);

    expect(customer.status).toBe(404);
    expect(product.status).toBe(404);
  });
});
