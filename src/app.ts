import type { Express } from 'express';
import type { AppConfig } from './config/index.js';
import type { Db } from './db/client.js';
import { NotImplementedError } from './domain/errors.js';
import type { CustomersClient } from './integrations/customers/customers-client.js';
import type { ProductsClient } from './integrations/products/products-client.js';
import type { ShipmentsClient } from './integrations/shipments/shipments-client.js';

/** Everything the app needs from outside. Tests pass mocks here. */
export interface AppDependencies {
  config: AppConfig;
  db: Db;
  customers: CustomersClient;
  products: ProductsClient;
  shipments: ShipmentsClient;
}

/**
 * Composition root: construct repositories -> services, mount express.json(), the module
 * routers and GET /health, then the error handler last. No business logic here.
 */
export function buildApp(deps: AppDependencies): Express {
  throw new NotImplementedError('buildApp');
}
