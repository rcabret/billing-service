import express, { type Express } from 'express';
import type { AppConfig } from './config/index.js';
import type { Db } from './db/client.js';
import type { ErrorResponse } from './http/common.js';
import { errorHandler } from './http/error-handler.js';
import type { CustomersClient } from './integrations/customers/customers-client.js';
import type { ProductsClient } from './integrations/products/products-client.js';
import type { ShipmentsClient } from './integrations/shipments/shipments-client.js';
import { CreditsRepository } from './modules/credits/credits.repository.js';
import { creditRoutes } from './modules/credits/credits.routes.js';
import { CreditsService } from './modules/credits/credits.service.js';
import { customerRoutes } from './modules/customers/customers.routes.js';
import { CustomersService } from './modules/customers/customers.service.js';
import { productRoutes } from './modules/products/products.routes.js';
import { ProductsService } from './modules/products/products.service.js';
import { PurchasesRepository } from './modules/purchases/purchases.repository.js';
import { purchaseRoutes } from './modules/purchases/purchases.routes.js';
import { PurchasesService } from './modules/purchases/purchases.service.js';
import { RefundsRepository } from './modules/refunds/refunds.repository.js';
import { refundRoutes } from './modules/refunds/refunds.routes.js';
import { RefundsService } from './modules/refunds/refunds.service.js';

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
  const { db, customers, products, shipments } = deps;
  const purchasesRepo = new PurchasesRepository();
  const credits = new CreditsService(db, new CreditsRepository(), customers);
  const refunds = new RefundsService(db, new RefundsRepository(), purchasesRepo, credits);
  const purchases = new PurchasesService(
    db,
    purchasesRepo,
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
  app.use(customerRoutes(new CustomersService(customers)));
  app.use(productRoutes(new ProductsService(products)));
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
