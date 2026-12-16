import { randomUUID } from 'node:crypto';
import { afterAll, describe, expect, it } from 'vitest';
import { createDb } from '../../src/db/client.js';
import { withTransaction } from '../../src/db/transaction.js';

const db = createDb(
  process.env.DATABASE_URL ?? 'postgres://billing:billing@localhost:5432/billing',
);

afterAll(async () => {
  await db.destroy();
});

async function findAccount(customerId: string): Promise<{ balance_cents: number } | undefined> {
  return db
    .selectFrom('credit_accounts')
    .select('balance_cents')
    .where('customer_id', '=', customerId)
    .executeTakeFirst();
}

describe('database', () => {
  it('returns BIGINT columns as numbers and commits a successful transaction', async () => {
    const customerId = randomUUID();

    await withTransaction(db, async (tx) => {
      await tx
        .insertInto('credit_accounts')
        .values({ customer_id: customerId, balance_cents: 1999 })
        .execute();
    });

    expect(await findAccount(customerId)).toEqual({ balance_cents: 1999 });

    await db.deleteFrom('credit_accounts').where('customer_id', '=', customerId).execute();
  });

  it('rolls back everything when the transaction throws', async () => {
    const customerId = randomUUID();

    await expect(
      withTransaction(db, async (tx) => {
        await tx
          .insertInto('credit_accounts')
          .values({ customer_id: customerId, balance_cents: 500 })
          .execute();
        throw new Error('boom');
      }),
    ).rejects.toThrow('boom');

    expect(await findAccount(customerId)).toBeUndefined();
  });
});
