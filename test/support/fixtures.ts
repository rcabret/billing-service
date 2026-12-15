import type { GetCustomerResponse, GetProductResponse } from '../../src/integrations/types.js';

export const aliceCustomer: GetCustomerResponse = {
  id: '11111111-1111-4111-8111-111111111111',
  name: 'Alice Example',
  email: 'alice@example.com',
  billingAddress: {
    line1: '1 Main St',
    city: 'Springfield',
    postalCode: '12345',
    state: 'CA',
    country: 'US',
  },
  shippingAddress: {
    line1: '1 Main St',
    city: 'Springfield',
    postalCode: '12345',
    state: 'CA',
    country: 'US',
  },
  createdAt: 1_700_000_000_000,
  lastModifiedAt: 1_700_000_000_000,
};

export const widgetProduct: GetProductResponse = {
  id: '22222222-2222-4222-8222-222222222222',
  sku: 'WIDGET-001',
  name: 'Widget',
  description: 'A very useful widget.',
  price: 19.99,
  createdAt: 1_700_000_000_000,
  lastModifiedAt: 1_700_000_000_000,
};
