import type { Kysely, Transaction } from 'kysely';
import { NotImplementedError } from '../domain/errors.js';
import type { Database } from './schema.js';

export type Db = Kysely<Database>;
export type Tx = Transaction<Database>;
/** Repositories accept either, so they can run inside or outside a transaction. */
export type DbOrTx = Db | Tx;

/** Create the Kysely instance over a pg Pool. Register a BIGINT -> number type parser here. */
export function createDb(databaseUrl: string): Db {
  throw new NotImplementedError('createDb');
}
