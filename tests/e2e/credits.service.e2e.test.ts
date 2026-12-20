import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../../src/db/client.js';
import {
  IdempotencyConflictError,
  InsufficientCreditError,
  NotFoundError,
} from '../../src/domain/errors.js';
import { cents } from '../../src/domain/money.js';
import { MockCustomersClient } from '../../src/integrations/customers/mock-customers-client.js';
import { CreditsQueries } from '../../src/modules/credits/credits.queries.js';
import {
  CreditsService,
  type AdjustCreditInput,
} from '../../src/modules/credits/credits.service.js';
import type { GetCustomerResponse } from '../../src/integrations/types.js';
import { TEST_DATABASE_URL } from '../support/database.js';
import { aliceCustomer } from '../support/fixtures.js';

const db = createDb(TEST_DATABASE_URL);
const upstreamCustomers = new Map<string, GetCustomerResponse>();
const service = new CreditsService(
  db,
  new CreditsQueries(),
  new MockCustomersClient(upstreamCustomers),
);

afterAll(async () => {
  await db.destroy();
});

/** Each test gets its own customer, so tests never share balances or need cleanup. */
function newCustomer(): string {
  const id = randomUUID();
  upstreamCustomers.set(id, { ...aliceCustomer, id });
  return id;
}

function adjustment(customerId: string, amount: number): AdjustCreditInput {
  return {
    customerId,
    amountCents: cents(amount),
    reason: 'test',
    initiatedBy: 'rep-1',
    idempotencyKey: randomUUID(),
  };
}

describe('CreditsService', () => {
  it('grant increases the balance and writes a GRANT ledger entry', async () => {
    const customerId = newCustomer();

    const { entry, account } = await service.grant(adjustment(customerId, 5000));

    expect(entry).toMatchObject({
      type: 'GRANT',
      amountCents: 5000,
      balanceAfterCents: 5000,
      initiatedBy: 'rep-1',
    });
    expect(account.balanceCents).toBe(5000);
    expect((await service.getBalance(customerId)).balanceCents).toBe(5000);
  });

  it('deduct stores a negative amount', async () => {
    const customerId = newCustomer();
    await service.grant(adjustment(customerId, 1000));

    const { entry } = await service.deduct(adjustment(customerId, 300));

    expect(entry).toMatchObject({ type: 'DEDUCTION', amountCents: -300, balanceAfterCents: 700 });
  });

  it('deduct below zero throws InsufficientCreditError and changes nothing', async () => {
    const customerId = newCustomer();
    await service.grant(adjustment(customerId, 1000));

    await expect(service.deduct(adjustment(customerId, 1500))).rejects.toThrow(
      InsufficientCreditError,
    );

    expect((await service.getBalance(customerId)).balanceCents).toBe(1000);
    expect(await service.listLedger(customerId, {})).toHaveLength(1);
  });

  it('repeating a grant with the same idempotency key does not double-credit', async () => {
    const customerId = newCustomer();
    const input = adjustment(customerId, 1000);

    const first = await service.grant(input);
    const second = await service.grant(input);

    expect(second.entry.id).toBe(first.entry.id);
    expect((await service.getBalance(customerId)).balanceCents).toBe(1000);
    expect(await service.listLedger(customerId, {})).toHaveLength(1);
  });

  it('reusing an idempotency key for a different amount is a conflict', async () => {
    const customerId = newCustomer();
    const input = adjustment(customerId, 1000);
    await service.grant(input);

    await expect(service.grant({ ...input, amountCents: cents(2000) })).rejects.toThrow(
      IdempotencyConflictError,
    );
  });

  it('concurrent deductions never overdraw the balance', async () => {
    const customerId = newCustomer();
    await service.grant(adjustment(customerId, 1000));

    const results = await Promise.allSettled(
      Array.from({ length: 10 }, () => service.deduct(adjustment(customerId, 300))),
    );

    // 1000 covers exactly three deductions of 300; the other seven must be rejected.
    expect(results.filter((r) => r.status === 'fulfilled')).toHaveLength(3);
    for (const r of results) {
      if (r.status === 'rejected') expect(r.reason).toBeInstanceOf(InsufficientCreditError);
    }
    expect((await service.getBalance(customerId)).balanceCents).toBe(100);
  });

  it('lists the ledger newest first, capped by limit', async () => {
    const customerId = newCustomer();
    for (const amount of [100, 200, 300]) {
      await service.grant(adjustment(customerId, amount));
    }

    const entries = await service.listLedger(customerId, { limit: 2 });

    expect(entries.map((e) => [e.amountCents, e.balanceAfterCents])).toEqual([
      [300, 600],
      [200, 300],
    ]);
  });

  it('returns a zero balance for a known customer with no account yet', async () => {
    const customerId = newCustomer();

    expect((await service.getBalance(customerId)).balanceCents).toBe(0);
  });

  it('rejects customers that do not exist upstream', async () => {
    const unknownId = randomUUID();

    await expect(service.grant(adjustment(unknownId, 100))).rejects.toThrow(NotFoundError);
    await expect(service.getBalance(unknownId)).rejects.toThrow(NotFoundError);
  });
});

describe('CreditsService.verifyBalance', () => {
  it('matches after grants and deductions', async () => {
    const customerId = newCustomer();
    await service.grant(adjustment(customerId, 5000));
    await service.deduct(adjustment(customerId, 1200));

    expect(await service.verifyBalance(customerId)).toEqual({
      customerId,
      balanceCents: 3800,
      ledgerSumCents: 3800,
      matches: true,
    });
  });

  it('matches at zero for a customer with no account yet', async () => {
    const customerId = newCustomer();

    expect(await service.verifyBalance(customerId)).toMatchObject({
      balanceCents: 0,
      ledgerSumCents: 0,
      matches: true,
    });
  });

  it('detects a balance changed outside the ledger', async () => {
    const customerId = newCustomer();
    await service.grant(adjustment(customerId, 1000));

    // Simulate a bad manual fix: the balance is edited directly, with no ledger entry.
    await db
      .updateTable('credit_accounts')
      .set({ balance_cents: 1500 })
      .where('customer_id', '=', customerId)
      .execute();

    expect(await service.verifyBalance(customerId)).toMatchObject({
      balanceCents: 1500,
      ledgerSumCents: 1000,
      matches: false,
    });
  });

  it('rejects customers that do not exist upstream', async () => {
    await expect(service.verifyBalance(randomUUID())).rejects.toThrow(NotFoundError);
  });
});
