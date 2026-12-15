import type { FastifyInstance } from 'fastify';
import { NotImplementedError } from '../../src/domain/errors.js';
import type { MockCustomersClient } from '../../src/integrations/customers/mock-customers-client.js';
import type { MockProductsClient } from '../../src/integrations/products/mock-products-client.js';
import type { MockShipmentsClient } from '../../src/integrations/shipments/mock-shipments-client.js';

export interface TestContext {
  app: FastifyInstance;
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
