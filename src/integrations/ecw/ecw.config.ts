import { env } from '@/config/env';

/**
 * ECW-specific configuration, derived from validated env.
 * Isolating it here means the rest of the integration never touches
 * `process.env` directly and can be swapped/mocked in tests.
 */
export const ecwConfig = Object.freeze({
  baseUrl: env.ECW_BASE_URL,
  authUrl: env.ECW_AUTH_URL,
  clientId: env.ECW_CLIENT_ID,
  clientSecret: env.ECW_CLIENT_SECRET,
  grantType: env.ECW_GRANT_TYPE,
  scope: env.ECW_SCOPE,
  /** Request timeout for ECW resource calls (ms). */
  timeoutMs: 10_000,
});

export type EcwConfig = typeof ecwConfig;
