import { describe, it } from 'vitest';

describe('purchases API', () => {
  it.todo('purchase debits credit, ships, and returns SHIPPED');
  it.todo('purchase with insufficient credit returns 409 and creates nothing');
  it.todo('snapshots price: later upstream price change does not alter the purchase');
  it.todo('shipment failure keeps purchase PENDING_SHIPMENT with debit, then worker retries');
  it.todo('exhausted shipment retries mark SHIPMENT_FAILED and auto-refund');
  it.todo('lists a customer purchases newest first with pagination');
});
