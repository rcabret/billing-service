import { buildApp } from './app.js';
import { loadConfig } from './config/index.js';
import { createDb } from './db/client.js';
import { MockCustomersClient } from './integrations/customers/mock-customers-client.js';
import { MockProductsClient } from './integrations/products/mock-products-client.js';
import { seedCustomers, seedProducts } from './integrations/seed.js';
import { MockShipmentsClient } from './integrations/shipments/mock-shipments-client.js';

/**
 * Entry point: loadConfig -> createDb -> mock upstream clients -> buildApp -> server.listen.
 * Handle SIGTERM for graceful shutdown.
 */
async function main(): Promise<void> {
  const config = loadConfig();
  const db = createDb(config.databaseUrl);
  const shipments = new MockShipmentsClient();
  shipments.behavior = config.mockShipments;

  const app = buildApp({
    config,
    db,
    customers: new MockCustomersClient(new Map(seedCustomers.map((c) => [c.id, c]))),
    products: new MockProductsClient(new Map(seedProducts.map((p) => [p.id, p]))),
    shipments,
  });

  const server = app.listen(config.port, () => {
    console.log(
      `Billing service listening on http://localhost:${config.port} (mock shipments: ${config.mockShipments})`,
    );
  });

  // Stop accepting requests, let in-flight ones finish, then close the DB pool.
  const shutdown = (): void => {
    server.close(() => {
      void db.destroy();
    });
  };
  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

main().catch((error: unknown) => {
  console.error('Failed to start:', error);
  process.exit(1);
});
