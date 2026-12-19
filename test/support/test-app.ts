import { randomUUID } from 'node:crypto';
import type { AddressInfo } from 'node:net';
import { buildApp } from '../../src/app.js';
import { createDb } from '../../src/db/client.js';
import { MockCustomersClient } from '../../src/integrations/customers/mock-customers-client.js';
import { MockProductsClient } from '../../src/integrations/products/mock-products-client.js';
import { MockShipmentsClient } from '../../src/integrations/shipments/mock-shipments-client.js';
import { aliceCustomer } from './fixtures.js';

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
  customers: MockCustomersClient;
  products: MockProductsClient;
  shipments: MockShipmentsClient;
  /** Send a JSON request. `T` is the response interface the test expects back. */
  request<T>(
    method: 'GET' | 'POST',
    path: string,
    options?: RequestOptions,
  ): Promise<ApiResponse<T>>;
  /** Add a new customer upstream and return its id. Unique per test: no shared balances. */
  newCustomer(): string;
  close(): Promise<void>;
}

/** Start the real app against the docker Postgres, with mock upstreams. */
export async function createTestContext(): Promise<TestContext> {
  const databaseUrl =
    process.env.DATABASE_URL ?? 'postgres://billing:billing@localhost:5432/billing';
  const db = createDb(databaseUrl);
  const customers = new MockCustomersClient();
  const products = new MockProductsClient();
  const shipments = new MockShipmentsClient();
  const app = buildApp({
    config: { port: 0, databaseUrl },
    db,
    customers,
    products,
    shipments,
  });

  const server = await new Promise<ReturnType<typeof app.listen>>((resolve) => {
    const listening = app.listen(0, () => resolve(listening));
  });
  const { port } = server.address() as AddressInfo;
  const baseUrl = `http://127.0.0.1:${port}`;

  return {
    baseUrl,
    customers,
    products,
    shipments,

    async request<T>(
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
    },

    newCustomer(): string {
      const id = randomUUID();
      customers.upsert({ ...aliceCustomer, id });
      return id;
    },

    async close(): Promise<void> {
      await new Promise<void>((resolve, reject) => {
        server.close((error) => (error ? reject(error) : resolve()));
      });
      await db.destroy();
    },
  };
}
