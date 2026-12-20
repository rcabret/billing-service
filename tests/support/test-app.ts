import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db/client.js';
import { MockCustomersClient } from '../../src/integrations/customers/mock-customers-client.js';
import { MockProductsClient } from '../../src/integrations/products/mock-products-client.js';
import { MockShipmentsClient } from '../../src/integrations/shipments/mock-shipments-client.js';
import type { GetCustomerResponse, GetProductResponse } from '../../src/integrations/types.js';
import { TEST_DATABASE_URL } from './database.js';
import { aliceCustomer, widgetProduct } from './fixtures.js';

export interface RequestOptions {
  body?: unknown;
  headers?: Record<string, string>;
}

export interface ApiResponse<T> {
  status: number;
  body: T;
}

export interface TestContext {
  /** The app's base URL, listening on a random free port. */
  baseUrl: string;
  /** The records the mock Customers/Products APIs serve: `.set()` simulates an upstream change. */
  upstreamCustomers: Map<string, GetCustomerResponse>;
  upstreamProducts: Map<string, GetProductResponse>;
  shipments: MockShipmentsClient;
  /** Send a JSON request. `T` is the response interface the test expects back. */
  request<T>(
    method: 'GET' | 'POST',
    path: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<T>>;
  /** Add a new customer upstream and return its id. Unique per test: no shared balances. */
  newCustomer(): string;
  /** Add a new $19.99 product upstream with SKU `SKU-<id>` and return its id. */
  newProduct(): string;
  /** Grant credit through the API (asserts it succeeded). */
  grant(customerId: string, amountCents: number): Promise<void>;
  close(): Promise<void>;
}

/** Start the real app against the docker Postgres, with mock upstreams. */
export async function createTestContext(): Promise<TestContext> {
  const databaseUrl = TEST_DATABASE_URL;
  const db = createDb(databaseUrl);
  const upstreamCustomers = new Map<string, GetCustomerResponse>();
  const upstreamProducts = new Map<string, GetProductResponse>();
  const shipments = new MockShipmentsClient();
  const app = buildApp({
    config: { port: 0, databaseUrl, mockShipments: 'succeed' },
    db,
    customers: new MockCustomersClient(upstreamCustomers),
    products: new MockProductsClient(upstreamProducts),
    shipments,
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  async function request<T>(
    method: 'GET' | 'POST',
    path: string,
    options: RequestOptions = {},
  ): Promise<ApiResponse<T>> {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: { 'content-type': 'application/json', ...options.headers },
      body: options.body === undefined ? undefined : JSON.stringify(options.body),
    });
    return { status: response.status, body: (await response.json()) as T };
  }

  return {
    baseUrl,
    upstreamCustomers,
    upstreamProducts,
    shipments,
    request,

    newCustomer(): string {
      const id = randomUUID();
      upstreamCustomers.set(id, { ...aliceCustomer, id });
      return id;
    },

    newProduct(): string {
      const id = randomUUID();
      upstreamProducts.set(id, { ...widgetProduct, id, sku: `SKU-${id}`, price: 19.99 });
      return id;
    },

    async grant(customerId: string, amountCents: number): Promise<void> {
      const { status } = await request('POST', `/customers/${customerId}/credits/grants`, {
        body: { amountCents, reason: 'test setup' },
        headers: { 'idempotency-key': randomUUID() },
      });
      if (status !== 201) throw new Error(`Grant failed with status ${status}`);
    },

    async close(): Promise<void> {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      await db.destroy();
    },
  };
}
