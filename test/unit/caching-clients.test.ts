import { describe, expect, it } from 'vitest';
import { CachingCustomersClient } from '../../src/integrations/customers/caching-customers-client.js';
import type { CustomersClient } from '../../src/integrations/customers/customers-client.js';
import { CachingProductsClient } from '../../src/integrations/products/caching-products-client.js';
import type { ProductsClient } from '../../src/integrations/products/products-client.js';
import { TtlCache } from '../../src/integrations/ttl-cache.js';
import type { GetCustomerResponse, GetProductResponse } from '../../src/integrations/types.js';
import { aliceCustomer, widgetProduct } from '../support/fixtures.js';

/** An upstream that counts calls and returns whatever `current` is set to. */
function countingCustomers(current: GetCustomerResponse | null): {
  client: CustomersClient;
  calls: () => number;
} {
  let calls = 0;
  return {
    client: {
      getCustomer: async (): Promise<GetCustomerResponse | null> => {
        calls += 1;
        return current;
      },
    },
    calls: (): number => calls,
  };
}

describe('CachingCustomersClient', () => {
  it('asks upstream once, then serves the cached customer until the TTL passes', async () => {
    let time = 0;
    const upstream = countingCustomers(aliceCustomer);
    const client = new CachingCustomersClient(upstream.client, new TtlCache(1000, () => time));

    await client.getCustomer(aliceCustomer.id);
    await client.getCustomer(aliceCustomer.id);
    expect(upstream.calls()).toBe(1);

    time = 1000;
    expect(await client.getCustomer(aliceCustomer.id)).toEqual(aliceCustomer);
    expect(upstream.calls()).toBe(2);
  });

  it('does not cache "not found"', async () => {
    const upstream = countingCustomers(null);
    const client = new CachingCustomersClient(upstream.client, new TtlCache(1000));

    expect(await client.getCustomer('missing')).toBeNull();
    expect(await client.getCustomer('missing')).toBeNull();
    expect(upstream.calls()).toBe(2);
  });
});

describe('CachingProductsClient', () => {
  it('serves a cached product without asking upstream again', async () => {
    let calls = 0;
    const upstream: ProductsClient = {
      getProduct: async (): Promise<GetProductResponse | null> => {
        calls += 1;
        return widgetProduct;
      },
    };
    const client = new CachingProductsClient(upstream, new TtlCache(1000));

    expect(await client.getProduct(widgetProduct.id)).toEqual(widgetProduct);
    expect(await client.getProduct(widgetProduct.id)).toEqual(widgetProduct);
    expect(calls).toBe(1);
  });
});
