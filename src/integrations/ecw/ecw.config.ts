import { env } from '@/config/env';

/** Signing algorithms we support for the client assertion. */
export type EcwAssertionAlg = 'RS384' | 'RS256';

/**
 * ECW-specific configuration, derived from validated env.
 * Isolating it here means the rest of the integration never touches
 * `process.env` directly and can be swapped/mocked in tests.
 */
export const ecwConfig = Object.freeze({
  baseUrl: env.ECW_BASE_URL,
  authUrl: env.ECW_AUTH_URL,
  clientId: env.ECW_CLIENT_ID,
  grantType: env.ECW_GRANT_TYPE,
  scope: env.ECW_SCOPE,

  /** Inline PEM. Empty when the key is supplied via `privateKeyPath` instead. */
  privateKey: env.ECW_PRIVATE_KEY ?? '',
  privateKeyPath: env.ECW_PRIVATE_KEY_PATH,
  kid: env.ECW_KID,
  assertionAlg: env.ECW_ASSERTION_ALG as EcwAssertionAlg,
  assertionExpSeconds: env.ECW_ASSERTION_EXP_SECONDS,

  /** Request timeout for ECW resource calls (ms). */
  timeoutMs: 10_000,
});

export type EcwConfig = typeof ecwConfig;
