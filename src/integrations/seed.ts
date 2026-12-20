import type { GetCustomerResponse, GetProductResponse } from './types.js';

/**
 * Demo data for the mock upstream APIs, so `npm run dev` has customers and products to use.
 * Fixed ids keep the README's curl examples working.
 */
const created = Date.UTC(2026, 0, 1);

function customer(
  id: string,
  name: string,
  email: string,
  address: GetCustomerResponse['shippingAddress'],
): GetCustomerResponse {
  return {
    id,
    name,
    email,
    billingAddress: address,
    shippingAddress: address,
    createdAt: created,
    lastModifiedAt: created,
  };
}

export const seedCustomers: GetCustomerResponse[] = [
  customer('11111111-1111-4111-8111-111111111111', 'Alice Example', 'alice@example.com', {
    line1: '1 Main St',
    city: 'Springfield',
    postalCode: '12345',
    state: 'CA',
    country: 'US',
  }),
  customer('33333333-3333-4333-8333-333333333333', 'Bob Example', 'bob@example.com', {
    line1: '2 Oak Ave',
    city: 'Springfield',
    postalCode: '12345',
    state: 'CA',
    country: 'US',
  }),
  customer('55555555-5555-4555-8555-555555555555', 'Carol Diaz', 'carol@example.com', {
    line1: '48 Harbor Rd',
    city: 'Portland',
    postalCode: '97201',
    state: 'OR',
    country: 'US',
  }),
  customer('66666666-6666-4666-8666-666666666666', 'Dev Patel', 'dev@example.com', {
    line1: '310 Elm St',
    city: 'Austin',
    postalCode: '78701',
    state: 'TX',
    country: 'US',
  }),
  customer('77777777-7777-4777-8777-777777777777', 'Erin Walsh', 'erin@example.com', {
    line1: '9 Beacon St',
    city: 'Boston',
    postalCode: '02108',
    state: 'MA',
    country: 'US',
  }),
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
