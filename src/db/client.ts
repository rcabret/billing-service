import { Kysely, PostgresDialect, type Transaction } from 'kysely';
import pg from 'pg';
import type { Database } from './schema.js';

export type Db = Kysely<Database>;
export type Tx = Transaction<Database>;
/** Query classes accept either, so they can run inside or outside a transaction. */
export type DbOrTx = Db | Tx;

// pg returns BIGINT (type id 20) as a string, because it can exceed JS's safe integer range.
// Our BIGINT columns hold cents, which stay far below Number.MAX_SAFE_INTEGER (~90 trillion USD).
const BIGINT_TYPE_ID = 20;
pg.types.setTypeParser(BIGINT_TYPE_ID, (value) => Number(value));

/** Create the Kysely instance over a pg connection pool. */
export function createDb(databaseUrl: string): Db {
  const pool = new pg.Pool({ connectionString: databaseUrl });
  return new Kysely<Database>({ dialect: new PostgresDialect({ pool }) });
}
