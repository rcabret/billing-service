import express, { type Express } from 'express';
import type { AppConfig } from './config/index.js';
import type { Db } from './db/client.js';
import type { ErrorResponse } from './http/common.js';
import { errorHandler } from './http/error-handler.js';
import { CachingCustomersClient } from './integrations/customers/caching-customers-client.js';
import type { CustomersClient } from './integrations/customers/customers-client.js';
import { CachingProductsClient } from './integrations/products/caching-products-client.js';
import type { ProductsClient } from './integrations/products/products-client.js';
import type { ShipmentsClient } from './integrations/shipments/shipments-client.js';
import { TtlCache } from './integrations/ttl-cache.js';
import { CreditsQueries } from './modules/credits/credits.queries.js';
import { creditRoutes } from './modules/credits/credits.routes.js';
import { CreditsService } from './modules/credits/credits.service.js';
import { customerRoutes } from './modules/customers/customers.routes.js';
import { CustomersService } from './modules/customers/customers.service.js';
import { productRoutes } from './modules/products/products.routes.js';
import { ProductsService } from './modules/products/products.service.js';
import { PurchasesQueries } from './modules/purchases/purchases.queries.js';
import { purchaseRoutes } from './modules/purchases/purchases.routes.js';
import { PurchasesService } from './modules/purchases/purchases.service.js';
import { RefundsQueries } from './modules/refunds/refunds.queries.js';
import { refundRoutes } from './modules/refunds/refunds.routes.js';
import { RefundsService } from './modules/refunds/refunds.service.js';

/** Everything the app needs from outside, passed in so each caller chooses the upstream clients. */
export interface AppDependencies {
  config: AppConfig;
  db: Db;
  customers: CustomersClient;
  products: ProductsClient;
  shipments: ShipmentsClient;
}

/** How long a cached customer or product is reused before asking upstream again. */
const UPSTREAM_CACHE_TTL_MS = 60_000;

/**
 * Composition root: construct query classes -> services, mount express.json(), the module
 * routers and GET /health, then the error handler last. No business logic here.
 */
export function buildApp(deps: AppDependencies): Express {
  const { db, customers, products, shipments } = deps;

  // Lookups and the credits existence check may use a customer or product up to a minute old.
  // Purchases get the direct clients: the price charged and the address shipped to must be current.
  const cachedCustomers = new CachingCustomersClient(
    customers,
    new TtlCache(UPSTREAM_CACHE_TTL_MS),
  );
  const cachedProducts = new CachingProductsClient(products, new TtlCache(UPSTREAM_CACHE_TTL_MS));

  const purchaseQueries = new PurchasesQueries();
  const credits = new CreditsService(db, new CreditsQueries(), cachedCustomers);
  const refunds = new RefundsService(db, new RefundsQueries(), purchaseQueries, credits);
  const purchases = new PurchasesService(
    db,
    purchaseQueries,
    credits,
    customers,
    products,
    shipments,
    refunds,
  );

  const app = express();
  app.use(express.json());

  app.get('/health', (_request, response) => {
    response.json({ status: 'ok' });
  });
  app.use(customerRoutes(new CustomersService(cachedCustomers)));
  app.use(productRoutes(new ProductsService(cachedProducts)));
  app.use(creditRoutes(credits));
  app.use(purchaseRoutes(purchases));
  app.use(refundRoutes(refunds));

  // Unknown routes get a JSON 404 instead of Express's default HTML page.
  app.use((_request, response) => {
    const body: ErrorResponse = { error: { code: 'NOT_FOUND', message: 'Route not found' } };
    response.status(404).json(body);
  });
  app.use(errorHandler);

  return app;
}
