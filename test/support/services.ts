import { randomUUID } from 'node:crypto';
import { createDb } from '../../src/db/client.js';
import { cents } from '../../src/domain/money.js';
import { MockCustomersClient } from '../../src/integrations/customers/mock-customers-client.js';
import { MockProductsClient } from '../../src/integrations/products/mock-products-client.js';
import { MockShipmentsClient } from '../../src/integrations/shipments/mock-shipments-client.js';
import { CreditsRepository } from '../../src/modules/credits/credits.repository.js';
import { CreditsService } from '../../src/modules/credits/credits.service.js';
import { PurchasesRepository } from '../../src/modules/purchases/purchases.repository.js';
import { PurchasesService } from '../../src/modules/purchases/purchases.service.js';
import { RefundsRepository } from '../../src/modules/refunds/refunds.repository.js';
import { RefundsService } from '../../src/modules/refunds/refunds.service.js';
import type { Db } from '../../src/db/client.js';
import { aliceCustomer, widgetProduct } from './fixtures.js';

export interface TestServices {
  db: Db;
  customers: MockCustomersClient;
  products: MockProductsClient;
  shipments: MockShipmentsClient;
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
  const db = createDb(
    process.env.DATABASE_URL ?? 'postgres://billing:billing@localhost:5432/billing',
  );
  const customers = new MockCustomersClient();
  const products = new MockProductsClient();
  const shipments = new MockShipmentsClient();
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

  async function newCustomer(creditCents: number): Promise<string> {
    const id = randomUUID();
    customers.upsert({ ...aliceCustomer, id });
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
    products.upsert({ ...widgetProduct, id, sku: `SKU-${id}`, price: 19.99 });
    return id;
  }

  return {
    db,
    customers,
    products,
    shipments,
    credits,
    purchases,
    refunds,
    newCustomer,
    newProduct,
  };
}
