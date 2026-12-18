import { describe, it } from 'vitest';

describe('credits API', () => {
  it.todo('grant increases balance and writes a GRANT ledger entry');
  it.todo('deduct below zero returns 409 INSUFFICIENT_CREDIT and changes nothing');
  it.todo('repeating a grant with the same Idempotency-Key does not double-credit');
  it.todo('concurrent deductions never overdraw the balance');
  it.todo('ledger lists every change with reason, initiatedBy and balanceAfter');
});
