import { NotImplementedError } from './domain/errors.js';

/**
 * Entry point: loadConfig -> createDb -> mock upstream clients -> buildApp -> server.listen.
 * Handle SIGTERM for graceful shutdown.
 */
async function main(): Promise<void> {
  throw new NotImplementedError('main');
}

void main();
