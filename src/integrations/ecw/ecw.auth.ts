import axios from 'axios';
import { ecwConfig } from './ecw.config';
import type { EcwTokenResponse } from './ecw.types';
import { ExternalApiError } from '@/shared/errors/app-error';

/**
 * Backend-to-backend (OAuth2 client_credentials) token manager.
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
 *   POST authUrl → cache { token, expiresAt } → return token
 *
 * The in-flight de-duplication guarantees that N concurrent callers trigger
 * at most ONE network request for a new token.
 */

interface CachedToken {
  accessToken: string;
  /** Epoch ms after which we treat the token as expired. */
  expiresAt: number;
}

/** Refresh this many ms *before* the real expiry to avoid edge-of-expiry races. */
const EXPIRY_BUFFER_MS = 60_000;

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

/** Calls the ECW token endpoint and caches the result. */
async function requestNewToken(): Promise<string> {
  const body = new URLSearchParams({
    grant_type: ecwConfig.grantType,
    client_id: ecwConfig.clientId,
    client_secret: ecwConfig.clientSecret,
  });
  if (ecwConfig.scope) {
    body.set('scope', ecwConfig.scope);
  }

  try {
    const { data } = await axios.post<EcwTokenResponse>(ecwConfig.authUrl, body, {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      timeout: ecwConfig.timeoutMs,
    });

    cachedToken = {
      accessToken: data.access_token,
      expiresAt: Date.now() + data.expires_in * 1000 - EXPIRY_BUFFER_MS,
    };

    return cachedToken.accessToken;
  } catch (error) {
    throw new ExternalApiError('Failed to obtain ECW access token', {
      cause: error instanceof Error ? error.message : String(error),
    });
  }
}

/** Test hook — clears the in-memory cache so tests start clean. */
export function __resetTokenCache(): void {
  cachedToken = null;
  inFlightRequest = null;
}
