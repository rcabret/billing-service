import { NotImplementedError } from '../domain/errors.js';

export interface AppConfig {
  port: number;
  databaseUrl: string;
  /** When undefined, the in-memory mock client is used. */
  customersApiUrl: string | undefined;
  productsApiUrl: string | undefined;
  shipmentsApiUrl: string | undefined;
  shipmentMaxAttempts: number;
}

/** Parse and validate process.env (with zod). Fail fast on bad config. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  throw new NotImplementedError('loadConfig');
}
