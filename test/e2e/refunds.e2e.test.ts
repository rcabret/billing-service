import { describe, it } from 'vitest';

describe('refunds API', () => {
  it.todo('full refund credits the customer and marks the purchase REFUNDED');
  it.todo('partial refunds accumulate and cannot exceed the purchase total');
  it.todo('repeating a refund with the same Idempotency-Key does not double-refund');
});
