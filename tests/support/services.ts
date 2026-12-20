import { randomUUID } from 'node:crypto';
import { createDb } from '../../src/db/client.js';
import { cents } from '../../src/domain/money.js';
import { MockCustomersClient } from '../../src/integrations/customers/mock-customers-client.js';
import { MockProductsClient } from '../../src/integrations/products/mock-products-client.js';
import { MockShipmentsClient } from '../../src/integrations/shipments/mock-shipments-client.js';
import type { ShipmentsClient } from '../../src/integrations/shipments/shipments-client.js';
import type {
  CreateShipmentRequest,
  GetCustomerResponse,
  GetProductResponse,
} from '../../src/integrations/types.js';
import { CreditsQueries } from '../../src/modules/credits/credits.queries.js';
import { CreditsService } from '../../src/modules/credits/credits.service.js';
import { PurchasesQueries } from '../../src/modules/purchases/purchases.queries.js';
import { PurchasesService } from '../../src/modules/purchases/purchases.service.js';
import { RefundsQueries } from '../../src/modules/refunds/refunds.queries.js';
import { RefundsService } from '../../src/modules/refunds/refunds.service.js';
import type { Db } from '../../src/db/client.js';
import { TEST_DATABASE_URL } from './database.js';
import { aliceCustomer, widgetProduct } from './fixtures.js';

export interface TestServices {
  db: Db;
  /** The records the mock Customers/Products APIs serve: `.set()` simulates an upstream change. */
  upstreamCustomers: Map<string, GetCustomerResponse>;
  upstreamProducts: Map<string, GetProductResponse>;
  shipments: MockShipmentsClient;
  /** Every CreateShipment request the services sent, oldest first. */
  shipmentRequests: CreateShipmentRequest[];
  credits: CreditsService;
  purchases: PurchasesService;
  refunds: RefundsService;
  /** A new customer with `creditCents` of credit. Unique per test: no shared balances. */
  newCustomer(creditCents: number): Promise<string>;
  /** A new $19.99 product with SKU `SKU-<id>`, so tests can change it without side effects. */
  newProduct(): string;
}

/**
 * Services wired against the docker Postgres with mock upstreams, for DB-level tests.
 * Call `db.destroy()` in afterAll.
 */
export function createServices(): TestServices {
  const db = createDb(TEST_DATABASE_URL);
  const upstreamCustomers = new Map<string, GetCustomerResponse>();
  const upstreamProducts = new Map<string, GetProductResponse>();
  const customers = new MockCustomersClient(upstreamCustomers);
  const products = new MockProductsClient(upstreamProducts);
  const shipments = new MockShipmentsClient();
  const shipmentRequests: CreateShipmentRequest[] = [];
  const recordingShipments: ShipmentsClient = {
    createShipment: (request) => {
      shipmentRequests.push(request);
      return shipments.createShipment(request);
    },
  };
  const purchaseQueries = new PurchasesQueries();
  const credits = new CreditsService(db, new CreditsQueries(), customers);
  const refunds = new RefundsService(db, new RefundsQueries(), purchaseQueries, credits);
  const purchases = new PurchasesService(
    db,
    purchaseQueries,
    credits,
    customers,
    products,
    recordingShipments,
    refunds,
  );

  async function newCustomer(creditCents: number): Promise<string> {
    const id = randomUUID();
    upstreamCustomers.set(id, { ...aliceCustomer, id });
    if (creditCents > 0) {
      await credits.grant({
        customerId: id,
        amountCents: cents(creditCents),
        reason: 'test setup',
        initiatedBy: 'rep-1',
        idempotencyKey: randomUUID(),
      });
    }
    return id;
  }

  function newProduct(): string {
    const id = randomUUID();
    upstreamProducts.set(id, { ...widgetProduct, id, sku: `SKU-${id}`, price: 19.99 });
    return id;
  }

  return {
    db,
    upstreamCustomers,
    upstreamProducts,
    shipments,
    shipmentRequests,
    credits,
    purchases,
    refunds,
    newCustomer,
    newProduct,
  };
}
