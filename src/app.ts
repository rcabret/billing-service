import type { FastifyInstance } from 'fastify';
import type { AppConfig } from './config/index.js';
import type { Db } from './db/client.js';
import { NotImplementedError } from './domain/errors.js';
import type { CustomersClient } from './integrations/customers/customers-client.js';
import type { ProductsClient } from './integrations/products/products-client.js';
import type { ShipmentsClient } from './integrations/shipments/shipments-client.js';
import type { ShipmentDispatcher } from './workers/shipment-dispatcher.js';

/** Everything the app needs from outside. Tests pass mocks here. */
export interface AppDependencies {
  config: AppConfig;
  db: Db;
  customers: CustomersClient;
  products: ProductsClient;
  shipments: ShipmentsClient;
}

export interface BuiltApp {
  server: FastifyInstance;
  dispatcher: ShipmentDispatcher;
}

/**
 * Composition root: construct repositories -> services -> dispatcher, register routes
 * and the error handler, add GET /health. No business logic here.
 */
export function buildApp(deps: AppDependencies): BuiltApp {
  throw new NotImplementedError('buildApp');
}
