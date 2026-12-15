import { NotImplementedError } from './domain/errors.js';

/**
 * Entry point: loadConfig -> createDb -> choose real or mock upstream clients ->
 * buildApp -> server.listen -> dispatcher.start. Handle SIGTERM for graceful shutdown.
 */
async function main(): Promise<void> {
  throw new NotImplementedError('main');
}

void main();
