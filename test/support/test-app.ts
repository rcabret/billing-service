import type { Server } from 'node:http';
import { NotImplementedError } from '../../src/domain/errors.js';
import type { MockCustomersClient } from '../../src/integrations/customers/mock-customers-client.js';
import type { MockProductsClient } from '../../src/integrations/products/mock-products-client.js';
import type { MockShipmentsClient } from '../../src/integrations/shipments/mock-shipments-client.js';

export interface TestContext {
  /** The app listening on a random free port; call it with fetch(`${baseUrl}/...`). */
  server: Server;
  baseUrl: string;
  customers: MockCustomersClient;
  products: MockProductsClient;
  shipments: MockShipmentsClient;
  /** Truncate all tables between tests. */
  reset(): Promise<void>;
  close(): Promise<void>;
}

/** Build the app against the docker Postgres with mock upstreams and seed fixtures. */
export async function createTestContext(): Promise<TestContext> {
  throw new NotImplementedError('createTestContext');
}
