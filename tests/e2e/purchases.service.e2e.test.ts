import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import {
  IdempotencyConflictError,
  InsufficientCreditError,
  NotFoundError,
} from '../../src/domain/errors.js';
import type { CreatePurchaseInput } from '../../src/modules/purchases/purchases.service.js';
import { aliceCustomer, widgetProduct } from '../support/fixtures.js';
import { createServices } from '../support/services.js';

const {
  db,
  upstreamProducts,
  shipments,
  shipmentRequests,
  credits,
  purchases: service,
  newCustomer,
  newProduct,
} = createServices();

afterAll(async () => {
  await db.destroy();
});

function purchase(customerId: string, productId: string, quantity = 1): CreatePurchaseInput {
  return { customerId, productId, quantity, initiatedBy: 'customer', idempotencyKey: randomUUID() };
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
    expect(shipmentRequests).toContainEqual({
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
    expect(shipmentRequests.some((r) => r.products[0]?.sku === `SKU-${productId}`)).toBe(false);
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

    upstreamProducts.set(productId, {
      ...widgetProduct,
      id: productId,
      sku: `SKU-${productId}`,
      price: 99.99,
    });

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

  it('on shipment failure marks SHIPMENT_FAILED and refunds the full amount', async () => {
    const customerId = await newCustomer(5000);

    shipments.behavior = 'fail';
    const result = await service.createPurchase(purchase(customerId, newProduct())).finally(() => {
      shipments.behavior = 'succeed';
    });

    expect(result).toMatchObject({ status: 'REFUNDED', refundedCents: 1999, shipmentId: null });
    expect((await credits.getBalance(customerId)).balanceCents).toBe(5000);

    const events = await service.getPurchaseHistory(result.id);
    expect(events.map((e) => [e.fromStatus, e.toStatus])).toEqual([
      [null, 'PENDING_SHIPMENT'],
      ['PENDING_SHIPMENT', 'SHIPMENT_FAILED'],
      ['SHIPMENT_FAILED', 'REFUNDED'],
    ]);
    expect(events[1]?.detail).toEqual({ error: 'CreateShipment failed' });

    // The debit and the refund both stay on record.
    const ledger = await credits.listLedger(customerId, {});
    expect(ledger.map((e) => [e.type, e.amountCents, e.initiatedBy])).toEqual([
      ['REFUND', 1999, 'system'],
      ['PURCHASE_DEBIT', -1999, 'customer'],
      ['GRANT', 5000, 'rep-1'],
    ]);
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
