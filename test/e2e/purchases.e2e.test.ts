import { describe, it } from 'vitest';

describe('purchases API', () => {
  it.todo('purchase debits credit, ships, and returns SHIPPED');
  it.todo('purchase with insufficient credit returns 409 and creates nothing');
  it.todo('snapshots price: later upstream price change does not alter the purchase');
  it.todo('shipment failure marks SHIPMENT_FAILED and auto-refunds the full amount');
  it.todo('repeating a purchase with the same Idempotency-Key does not double-charge');
  it.todo('lists purchases of a customer newest first, capped by limit');
});
