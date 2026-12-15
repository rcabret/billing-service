import { describe, it } from 'vitest';

describe('purchase state machine', () => {
  it.todo('allows PENDING_SHIPMENT -> SHIPPED');
  it.todo('rejects REFUNDED -> SHIPPED');
  it.todo('moves to PARTIALLY_REFUNDED then REFUNDED as refunds accumulate');
});
