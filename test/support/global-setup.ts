import pg from 'pg';
import { migrate } from '../../src/db/migrate.js';
import { TEST_DATABASE_URL } from './database.js';

/** Vitest globalSetup for the e2e tests: create the test database if missing, then migrate it. */
export default async function setup(): Promise<void> {
  const url = new URL(TEST_DATABASE_URL);
  const name = url.pathname.slice(1);

  // CREATE DATABASE has to run while connected to another database.
  url.pathname = '/postgres';
  const admin = new pg.Client({ connectionString: url.toString() });
  await admin.connect();
  try {
    const existing = await admin.query('SELECT 1 FROM pg_database WHERE datname = $1', [name]);
    if (existing.rowCount === 0) {
      // Identifiers can't be query parameters; pg's escapeIdentifier quotes the name safely.
      await admin.query(`CREATE DATABASE ${admin.escapeIdentifier(name)}`);
    }
  } finally {
    await admin.end();
  }

  await migrate(TEST_DATABASE_URL);
}
