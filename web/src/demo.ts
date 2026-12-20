// The mock upstreams' seed data, so a rep can click a customer or product instead of pasting
// a UUID (the upstream APIs have no "list" endpoints). Only ids and names are used here;
// prices always come from the API in cents.
import { seedCustomers, seedProducts } from '../../src/integrations/seed.js';

export const demoCustomers = seedCustomers.map(({ id, name }) => ({ id, name }));
export const demoProducts = seedProducts.map(({ id, name }) => ({ id, name }));
