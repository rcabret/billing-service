import { NotImplementedError } from '../domain/errors.js';
import type { Db, Tx } from './client.js';

/**
 * Run `fn` in a single DB transaction. Every money movement goes through this.
 * Consider SERIALIZABLE or row locks (SELECT ... FOR UPDATE on credit_accounts) + retry on 40001.
 */
export async function withTransaction<T>(db: Db, fn: (tx: Tx) => Promise<T>): Promise<T> {
  throw new NotImplementedError('withTransaction');
}
