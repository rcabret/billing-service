import { NotImplementedError } from '../domain/errors.js';

/**
 * Shared fetch wrapper for the real upstream clients: timeout, JSON parsing,
 * mapping 4XX/5XX to UpstreamError. Real HTTP clients are optional; mocks are the default.
 */
export async function fetchJson<TResponse>(
  url: string,
  init: { method: 'GET' | 'POST'; body?: unknown; timeoutMs: number },
): Promise<TResponse> {
  throw new NotImplementedError('fetchJson');
}
