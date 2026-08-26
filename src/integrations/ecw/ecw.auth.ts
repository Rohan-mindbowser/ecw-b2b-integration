import axios, { isAxiosError } from 'axios';
import { ecwConfig } from './ecw.config';
import { createClientAssertion } from './ecw.client-assertion';
import type { EcwTokenResponse } from './ecw.types';
import { AppError, ExternalApiError } from '@/shared/errors/app-error';

/**
 * Backend-to-backend token manager (SMART Backend Services).
 *
 * We authenticate with a signed JWT `client_assertion` rather than a shared
 * secret — see ./ecw.client-assertion.ts for how the JWT is built.
 *
 * Token lifecycle:
 *
 *   getAccessToken()
 *        │
 *        ▼
 *   cached token still valid? ──── yes ──▶ return cached token
 *        │ no
 *        ▼
 *   request already in flight? ── yes ──▶ await that same promise
 *        │ no
 *        ▼
 *   sign assertion → POST authUrl → cache { token, expiresAt } → return token
 *
 * The in-flight de-duplication guarantees that N concurrent callers trigger
 * at most ONE network request for a new token.
 */

/** RFC 7523 — identifies the credential we put in `client_assertion`. */
const CLIENT_ASSERTION_TYPE = 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer';

interface CachedToken {
  accessToken: string;
  /** Epoch ms after which we treat the token as expired. */
  expiresAt: number;
}

/** Refresh this many ms *before* the real expiry to avoid edge-of-expiry races. */
const EXPIRY_BUFFER_MS = 60_000;

/** Assumed lifetime when ECW omits or mangles `expires_in`. */
const FALLBACK_TOKEN_LIFETIME_SECONDS = 300;

let cachedToken: CachedToken | null = null;
let inFlightRequest: Promise<string> | null = null;

/** Returns a valid access token, reusing the cached one when possible. */
export async function getAccessToken(): Promise<string> {
  if (cachedToken && Date.now() < cachedToken.expiresAt) {
    return cachedToken.accessToken;
  }

  // Collapse concurrent refreshes into a single network call.
  if (!inFlightRequest) {
    inFlightRequest = requestNewToken().finally(() => {
      inFlightRequest = null;
    });
  }

  return inFlightRequest;
}

/** Signs a fresh assertion, exchanges it for a token, and caches the result. */
async function requestNewToken(): Promise<string> {
  const body = new URLSearchParams({
    grant_type: ecwConfig.grantType,
    client_assertion_type: CLIENT_ASSERTION_TYPE,
    client_assertion: createClientAssertion(ecwConfig.authUrl),
  });
  if (ecwConfig.scope) {
    body.set('scope', ecwConfig.scope);
  }

  try {
    const { data } = await axios.post<EcwTokenResponse>(ecwConfig.authUrl, body, {
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        Accept: 'application/json',
      },
      timeout: ecwConfig.timeoutMs,
    });

    // ECW answers some failures with an HTML error page and a 2xx-looking body,
    // so confirm we actually got a token rather than caching `undefined`.
    if (!data || typeof data.access_token !== 'string' || data.access_token.length === 0) {
      throw new ExternalApiError('ECW token response contained no access_token', {
        received: summarize(data),
      });
    }

    const lifetimeMs = tokenLifetimeMs(data.expires_in);
    cachedToken = {
      accessToken: data.access_token,
      // Never let the safety buffer swallow a genuinely short-lived token.
      expiresAt: Date.now() + lifetimeMs - Math.min(EXPIRY_BUFFER_MS, lifetimeMs / 2),
    };

    return cachedToken.accessToken;
  } catch (error) {
    // Our own typed errors already describe the failure — don't bury them.
    if (error instanceof AppError) {
      throw error;
    }

    if (isAxiosError(error)) {
      throw new ExternalApiError('Failed to obtain ECW access token', {
        status: error.response?.status,
        code: error.code,
        body: summarize(error.response?.data),
      });
    }

    throw new ExternalApiError('Failed to obtain ECW access token', {
      cause: error instanceof Error ? error.message : String(error),
    });
  }
}

/** `expires_in` in ms, falling back when ECW sends something unusable. */
function tokenLifetimeMs(expiresIn: unknown): number {
  return typeof expiresIn === 'number' && Number.isFinite(expiresIn) && expiresIn > 0
    ? expiresIn * 1000
    : FALLBACK_TOKEN_LIFETIME_SECONDS * 1000;
}

/** Condense an upstream body for error details (ECW error pages are large HTML). */
function summarize(data: unknown): string {
  if (data === undefined || data === null) return String(data);
  const text = typeof data === 'string' ? data : JSON.stringify(data);
  return text.length > 300 ? `${text.slice(0, 300)}…` : text;
}

/** Test hook — clears the in-memory cache so tests start clean. */
export function __resetTokenCache(): void {
  cachedToken = null;
  inFlightRequest = null;
}
