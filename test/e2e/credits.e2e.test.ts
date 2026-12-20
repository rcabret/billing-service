import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import type { ErrorResponse, ListResponse } from '../../src/http/common.js';
import type {
  BalanceCheckResponse,
  CreditAdjustmentResponse,
  CreditBalanceResponse,
  LedgerEntryResponse,
} from '../../src/modules/credits/credits.contracts.js';
import { createTestContext, type ApiResponse, type TestContext } from '../support/test-app.js';

let ctx: TestContext;

beforeAll(async () => {
  ctx = await createTestContext();
});

afterAll(async () => {
  await ctx.close();
});

/** POST a grant or deduction with a fresh Idempotency-Key unless one is given. */
function adjust<T>(
  customerId: string,
  kind: 'grants' | 'deductions',
  amountCents: number,
  idempotencyKey: string = randomUUID(),
): Promise<ApiResponse<T>> {
  return ctx.request<T>('POST', `/customers/${customerId}/credits/${kind}`, {
    body: { amountCents, reason: `test ${kind}` },
    headers: { 'idempotency-key': idempotencyKey, 'x-initiated-by': 'rep-1' },
  });
}

async function balanceOf(customerId: string): Promise<number> {
  const { body } = await ctx.request<CreditBalanceResponse>(
    'GET',
    `/customers/${customerId}/credits/balance`,
  );
  return body.balanceCents;
}

describe('credits API', () => {
  it('grant increases balance and writes a GRANT ledger entry', async () => {
    const customerId = ctx.newCustomer();

    const { status, body } = await adjust<CreditAdjustmentResponse>(customerId, 'grants', 5000);

    expect(status).toBe(201);
    expect(body.entry).toMatchObject({
      type: 'GRANT',
      amountCents: 5000,
      balanceAfterCents: 5000,
      reason: 'test grants',
      initiatedBy: 'rep-1',
    });
    expect(body.balance).toMatchObject({ customerId, balanceCents: 5000 });
    expect(body.entry).not.toHaveProperty('idempotencyKey');
    expect(await balanceOf(customerId)).toBe(5000);
  });

  it('deduct below zero returns 409 INSUFFICIENT_CREDIT and changes nothing', async () => {
    const customerId = ctx.newCustomer();
    await adjust(customerId, 'grants', 1000);

    const { status, body } = await adjust<ErrorResponse>(customerId, 'deductions', 1500);

    expect(status).toBe(409);
    expect(body.error.code).toBe('INSUFFICIENT_CREDIT');
    expect(await balanceOf(customerId)).toBe(1000);
  });

  it('repeating a grant with the same Idempotency-Key does not double-credit', async () => {
    const customerId = ctx.newCustomer();
    const key = randomUUID();

    const first = await adjust<CreditAdjustmentResponse>(customerId, 'grants', 1000, key);
    const second = await adjust<CreditAdjustmentResponse>(customerId, 'grants', 1000, key);

    expect(second.body.entry.id).toBe(first.body.entry.id);
    expect(await balanceOf(customerId)).toBe(1000);
  });

  it('reusing an Idempotency-Key for a different amount returns 409', async () => {
    const customerId = ctx.newCustomer();
    const key = randomUUID();
    await adjust(customerId, 'grants', 1000, key);

    const { status, body } = await adjust<ErrorResponse>(customerId, 'grants', 2000, key);

    expect(status).toBe(409);
    expect(body.error.code).toBe('IDEMPOTENCY_CONFLICT');
    expect(await balanceOf(customerId)).toBe(1000);
  });

  it('ledger lists every change with reason, initiatedBy and balanceAfter', async () => {
    const customerId = ctx.newCustomer();
    await adjust(customerId, 'grants', 1000);
    await adjust(customerId, 'deductions', 300);

    const { status, body } = await ctx.request<ListResponse<LedgerEntryResponse>>(
      'GET',
      `/customers/${customerId}/credits/ledger`,
    );

    expect(status).toBe(200);
    expect(body.items.map((e) => [e.type, e.amountCents, e.balanceAfterCents])).toEqual([
      ['DEDUCTION', -300, 700],
      ['GRANT', 1000, 1000],
    ]);
    expect(body.items[0]).toMatchObject({ reason: 'test deductions', initiatedBy: 'rep-1' });
  });

  it('requires an Idempotency-Key header on writes', async () => {
    const { status, body } = await ctx.request<ErrorResponse>(
      'POST',
      `/customers/${ctx.newCustomer()}/credits/grants`,
      { body: { amountCents: 100, reason: 'no key' } },
    );

    expect(status).toBe(400);
    expect(body.error.code).toBe('VALIDATION_ERROR');
  });

  it('rejects invalid input with 400', async () => {
    const customerId = ctx.newCustomer();

    const negative = await adjust<ErrorResponse>(customerId, 'grants', -5);
    const fraction = await adjust<ErrorResponse>(customerId, 'grants', 1.5);
    const badId = await ctx.request<ErrorResponse>('GET', '/customers/not-a-uuid/credits/balance');

    for (const response of [negative, fraction, badId]) {
      expect(response.status).toBe(400);
      expect(response.body.error.code).toBe('VALIDATION_ERROR');
    }
  });

  it('verify reports whether the balance matches the ledger', async () => {
    const customerId = ctx.newCustomer();
    await adjust(customerId, 'grants', 2500);
    await adjust(customerId, 'deductions', 500);

    const { status, body } = await ctx.request<BalanceCheckResponse>(
      'GET',
      `/customers/${customerId}/credits/verify`,
    );

    expect(status).toBe(200);
    expect(body).toEqual({ customerId, balanceCents: 2000, ledgerSumCents: 2000, matches: true });
  });

  it('returns 404 for a customer that does not exist upstream', async () => {
    const { status, body } = await ctx.request<ErrorResponse>(
      'GET',
      `/customers/${randomUUID()}/credits/balance`,
    );

    expect(status).toBe(404);
    expect(body.error.code).toBe('NOT_FOUND');
  });
});
