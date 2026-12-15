import { z } from 'zod';

export interface AppConfig {
  port: number;
  databaseUrl: string;
  /** When undefined, the in-memory mock client is used. */
  customersApiUrl: string | undefined;
  productsApiUrl: string | undefined;
  shipmentsApiUrl: string | undefined;
  shipmentMaxAttempts: number;
}

/** Empty strings (e.g. `PRODUCTS_API_URL=` in .env) mean "not set". */
const optionalUrl = z
  .string()
  .optional()
  .transform((value) => (value ? value : undefined))
  .pipe(z.string().url().optional());

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  CUSTOMERS_API_URL: optionalUrl,
  PRODUCTS_API_URL: optionalUrl,
  SHIPMENTS_API_URL: optionalUrl,
  SHIPMENT_MAX_ATTEMPTS: z.coerce.number().int().positive().default(5),
});

/** Parse and validate process.env (with zod). Fail fast on bad config. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n  ${problems.join('\n  ')}`);
  }
  const e = result.data;
  return {
    port: e.PORT,
    databaseUrl: e.DATABASE_URL,
    customersApiUrl: e.CUSTOMERS_API_URL,
    productsApiUrl: e.PRODUCTS_API_URL,
    shipmentsApiUrl: e.SHIPMENTS_API_URL,
    shipmentMaxAttempts: e.SHIPMENT_MAX_ATTEMPTS,
  };
}
