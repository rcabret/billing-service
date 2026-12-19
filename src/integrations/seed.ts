import type { GetCustomerResponse, GetProductResponse } from './types.js';

/**
 * Demo data for the mock upstream APIs, so `npm run dev` has customers and products to use.
 * Fixed ids keep the README's curl examples working.
 */
const address = {
  line1: '1 Main St',
  city: 'Springfield',
  postalCode: '12345',
  state: 'CA',
  country: 'US',
};
const created = Date.UTC(2026, 0, 1);

export const seedCustomers: GetCustomerResponse[] = [
  {
    id: '11111111-1111-4111-8111-111111111111',
    name: 'Alice Example',
    email: 'alice@example.com',
    billingAddress: address,
    shippingAddress: address,
    createdAt: created,
    lastModifiedAt: created,
  },
  {
    id: '33333333-3333-4333-8333-333333333333',
    name: 'Bob Example',
    email: 'bob@example.com',
    billingAddress: { ...address, line1: '2 Oak Ave' },
    shippingAddress: { ...address, line1: '2 Oak Ave' },
    createdAt: created,
    lastModifiedAt: created,
  },
];

export const seedProducts: GetProductResponse[] = [
  {
    id: '22222222-2222-4222-8222-222222222222',
    sku: 'WIDGET-001',
    name: 'Widget',
    description: 'A very useful widget.',
    price: 19.99,
    createdAt: created,
    lastModifiedAt: created,
  },
  {
    id: '44444444-4444-4444-8444-444444444444',
    sku: 'GADGET-001',
    name: 'Gadget',
    description: 'A slightly fancier gadget.',
    price: 49.5,
    createdAt: created,
    lastModifiedAt: created,
  },
];
