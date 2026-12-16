import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../../src/db/client.js';
import {
  IdempotencyConflictError,
  InsufficientCreditError,
  NotFoundError,
} from '../../src/domain/errors.js';
import { cents } from '../../src/domain/money.js';
import { MockCustomersClient } from '../../src/integrations/customers/mock-customers-client.js';
import { MockProductsClient } from '../../src/integrations/products/mock-products-client.js';
import { MockShipmentsClient } from '../../src/integrations/shipments/mock-shipments-client.js';
import { CreditsRepository } from '../../src/modules/credits/credits.repository.js';
import { CreditsService } from '../../src/modules/credits/credits.service.js';
import { PurchasesRepository } from '../../src/modules/purchases/purchases.repository.js';
import {
  PurchasesService,
  type CreatePurchaseInput,
} from '../../src/modules/purchases/purchases.service.js';
import { RefundsRepository } from '../../src/modules/refunds/refunds.repository.js';
import { RefundsService } from '../../src/modules/refunds/refunds.service.js';
import { aliceCustomer, widgetProduct } from '../support/fixtures.js';

const db = createDb(
  process.env.DATABASE_URL ?? 'postgres://billing:billing@localhost:5432/billing',
);
const customers = new MockCustomersClient();
const products = new MockProductsClient();
const shipments = new MockShipmentsClient();
const purchasesRepo = new PurchasesRepository();
const credits = new CreditsService(db, new CreditsRepository(), customers);
const refunds = new RefundsService(db, new RefundsRepository(), purchasesRepo, credits);
const service = new PurchasesService(
  db,
  purchasesRepo,
  credits,
  customers,
  products,
  shipments,
  refunds,
);

afterAll(async () => {
  await db.destroy();
});

/** Each test gets its own customer, so tests never share balances or need cleanup. */
async function newCustomer(creditCents: number): Promise<string> {
  const id = randomUUID();
  customers.upsert({ ...aliceCustomer, id });
  if (creditCents > 0) {
    await credits.grant({
      customerId: id,
      amountCents: cents(creditCents),
      reason: 'test setup',
      actor: 'rep-1',
      idempotencyKey: randomUUID(),
    });
  }
  return id;
}

/** A fresh $19.99 product with a unique SKU, so tests can change it without side effects. */
function newProduct(): string {
  const id = randomUUID();
  products.upsert({ ...widgetProduct, id, sku: `SKU-${id}`, price: 19.99 });
  return id;
}

function purchase(customerId: string, productId: string, quantity = 1): CreatePurchaseInput {
  return { customerId, productId, quantity, actor: 'customer', idempotencyKey: randomUUID() };
}

describe('PurchasesService', () => {
  it('debits credit, ships the product and returns SHIPPED', async () => {
    const customerId = await newCustomer(5000);
    const productId = newProduct();

    const result = await service.createPurchase(purchase(customerId, productId, 2));

    expect(result).toMatchObject({
      status: 'SHIPPED',
      unitPriceCents: 1999,
      totalCents: 3998,
      shippingAddress: aliceCustomer.shippingAddress,
    });
    expect(result.shipmentId).not.toBeNull();
    expect((await credits.getBalance(customerId)).balanceCents).toBe(1002);

    const [debit] = await credits.listLedger(customerId, { limit: 1 });
    expect(debit).toMatchObject({
      type: 'PURCHASE_DEBIT',
      amountCents: -3998,
      purchaseId: result.id,
    });
    expect(shipments.requests).toContainEqual({
      shippingAddress: aliceCustomer.shippingAddress,
      products: [{ sku: `SKU-${productId}`, quantity: 2 }],
    });
  });

  it('with insufficient credit throws and creates nothing', async () => {
    const customerId = await newCustomer(1000);
    const productId = newProduct();

    await expect(service.createPurchase(purchase(customerId, productId))).rejects.toThrow(
      InsufficientCreditError,
    );

    expect(await service.listPurchases(customerId, {})).toHaveLength(0);
    expect((await credits.getBalance(customerId)).balanceCents).toBe(1000);
    expect(shipments.requests.some((r) => r.products[0]?.sku === `SKU-${productId}`)).toBe(false);
  });

  it('throws InsufficientCreditError for a customer who never had credit', async () => {
    const customerId = await newCustomer(0);

    await expect(service.createPurchase(purchase(customerId, newProduct()))).rejects.toThrow(
      InsufficientCreditError,
    );
  });

  it('keeps the price it was bought at when the upstream price changes later', async () => {
    const customerId = await newCustomer(5000);
    const productId = newProduct();
    const bought = await service.createPurchase(purchase(customerId, productId));

    products.upsert({ ...widgetProduct, id: productId, sku: `SKU-${productId}`, price: 99.99 });

    expect(await service.getPurchase(bought.id)).toMatchObject({
      unitPriceCents: 1999,
      totalCents: 1999,
    });
  });

  it('repeating a purchase with the same idempotency key does not double-charge', async () => {
    const customerId = await newCustomer(5000);
    const input = purchase(customerId, newProduct());

    const first = await service.createPurchase(input);
    const second = await service.createPurchase(input);

    expect(second.id).toBe(first.id);
    expect((await credits.getBalance(customerId)).balanceCents).toBe(5000 - 1999);
    expect(await service.listPurchases(customerId, {})).toHaveLength(1);
  });

  it('reusing an idempotency key for a different purchase is a conflict', async () => {
    const customerId = await newCustomer(5000);
    const input = purchase(customerId, newProduct());
    await service.createPurchase(input);

    await expect(service.createPurchase({ ...input, quantity: 2 })).rejects.toThrow(
      IdempotencyConflictError,
    );
  });

  it('records the status history', async () => {
    const customerId = await newCustomer(5000);
    const bought = await service.createPurchase(purchase(customerId, newProduct()));

    const events = await service.getPurchaseHistory(bought.id);

    expect(events.map((e) => [e.fromStatus, e.toStatus])).toEqual([
      [null, 'PENDING_SHIPMENT'],
      ['PENDING_SHIPMENT', 'SHIPPED'],
    ]);
  });

  it('lists purchases of a customer newest first, capped by limit', async () => {
    const customerId = await newCustomer(10_000);
    const ids: string[] = [];
    for (let i = 0; i < 3; i++) {
      ids.push((await service.createPurchase(purchase(customerId, newProduct()))).id);
    }

    const listed = await service.listPurchases(customerId, { limit: 2 });

    expect(listed.map((p) => p.id)).toEqual([ids[2], ids[1]]);
  });

  it('rejects unknown customers and products', async () => {
    const customerId = await newCustomer(5000);

    await expect(service.createPurchase(purchase(randomUUID(), newProduct()))).rejects.toThrow(
      NotFoundError,
    );
    await expect(service.createPurchase(purchase(customerId, randomUUID()))).rejects.toThrow(
      NotFoundError,
    );
    await expect(service.getPurchase(randomUUID())).rejects.toThrow(NotFoundError);
  });
});
