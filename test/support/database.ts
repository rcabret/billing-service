/**
 * The e2e tests' own database, in the same Postgres container as the app's `billing` database.
 * Tests create a fresh customer each and never clean up, so they must not share the database
 * that `npm run dev` and the CS app read.
 */
export const TEST_DATABASE_URL =
  process.env.TEST_DATABASE_URL ?? 'postgres://billing:billing@localhost:5432/billing_test';
