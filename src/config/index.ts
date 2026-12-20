import { z } from 'zod';
import type { MockShipmentBehavior } from '../integrations/shipments/mock-shipments-client.js';

export interface AppConfig {
  port: number;
  databaseUrl: string;
  /** How the mock Shipments API behaves. 'fail' lets you demo the auto-refund path. */
  mockShipments: MockShipmentBehavior;
}

const envSchema = z.object({
  PORT: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1),
  MOCK_SHIPMENTS: z.enum(['succeed', 'fail']).default('succeed'),
});

/** Parse and validate process.env (with zod). Fail fast on bad config. */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const result = envSchema.safeParse(env);
  if (!result.success) {
    const problems = result.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`);
    throw new Error(`Invalid environment configuration:\n  ${problems.join('\n  ')}`);
  }
  return {
    port: result.data.PORT,
    databaseUrl: result.data.DATABASE_URL,
    mockShipments: result.data.MOCK_SHIPMENTS,
  };
}
