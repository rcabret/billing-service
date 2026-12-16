import type { Db, Tx } from './client.js';

/**
 * Run `fn` in a single DB transaction: commit if it resolves, roll back if it throws.
 * Every money movement goes through this. Concurrency is handled with row locks
 * (SELECT ... FOR UPDATE on credit_accounts) inside `fn`.
 */
export async function withTransaction<T>(db: Db, fn: (tx: Tx) => Promise<T>): Promise<T> {
  return db.transaction().execute(fn);
}
