import { NotImplementedError } from '../domain/errors.js';

/** Apply db/migrations/*.sql in order, tracking applied files in a migrations table. */
export async function migrate(databaseUrl: string): Promise<void> {
  throw new NotImplementedError('migrate');
}

// TODO: when run as a script (npm run db:migrate), call migrate(loadConfig().databaseUrl).
