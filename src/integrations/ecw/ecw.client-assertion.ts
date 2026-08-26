import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { ecwConfig, type EcwAssertionAlg } from './ecw.config';
import { AppError } from '@/shared/errors/app-error';

/**
 * Builds the signed `client_assertion` JWT for SMART Backend Services
 * (asymmetric client authentication, RFC 7523).
 *
 * @see https://www.hl7.org/fhir/smart-app-launch/client-confidential-asymmetric.html
 *
 *   header  { alg, typ: 'JWT', kid }
 *   payload { iss: clientId, sub: clientId, aud: tokenEndpoint, jti, exp, iat }
 *   signature = sign(base64url(header) + '.' + base64url(payload), privateKey)
 *
 * ECW verifies the signature against the public key registered in our JWKS,
 * which is why no shared `client_secret` is involved anywhere in this flow.
 */

/** JWT `alg` value → the algorithm name Node's crypto.createSign expects. */
const SIGNING_ALGORITHMS: Record<EcwAssertionAlg, string> = {
  RS384: 'RSA-SHA384',
  RS256: 'RSA-SHA256',
};

const base64url = (value: string | Buffer): string =>
  Buffer.from(value).toString('base64url');

/**
 * Parsed private key, loaded once on first use.
 * Memoized so we neither re-read the file nor re-parse the PEM per request.
 */
let privateKey: crypto.KeyObject | null = null;

/** Reads + parses the configured private key, failing loudly if it is unusable. */
function loadPrivateKey(): crypto.KeyObject {
  if (privateKey) {
    return privateKey;
  }

  let pem: string;
  if (ecwConfig.privateKeyPath) {
    try {
      pem = readFileSync(ecwConfig.privateKeyPath, 'utf8');
    } catch (error) {
      throw new AppError(
        `Could not read ECW private key at '${ecwConfig.privateKeyPath}'`,
        500,
        { cause: error instanceof Error ? error.message : String(error) },
      );
    }
  } else {
    pem = ecwConfig.privateKey;
  }

  try {
    privateKey = crypto.createPrivateKey(pem);
  } catch (error) {
    throw new AppError('ECW private key is not a valid PEM private key', 500, {
      cause: error instanceof Error ? error.message : String(error),
    });
  }

  return privateKey;
}

/**
 * Creates a short-lived, single-use client assertion.
 *
 * @param audience Token endpoint the assertion is valid for. The `aud` claim
 *   MUST match the URL we post to, so it defaults to the configured auth URL.
 */
export function createClientAssertion(audience: string = ecwConfig.authUrl): string {
  const key = loadPrivateKey();
  const now = Math.floor(Date.now() / 1000);

  const header = {
    alg: ecwConfig.assertionAlg,
    typ: 'JWT',
    // Only present when we publish multiple keys; ECW uses it to pick one.
    ...(ecwConfig.kid ? { kid: ecwConfig.kid } : {}),
  };

  const payload = {
    iss: ecwConfig.clientId,
    sub: ecwConfig.clientId,
    aud: audience,
    jti: crypto.randomUUID(),
    exp: now + ecwConfig.assertionExpSeconds,
    iat: now,
  };

  const signingInput = `${base64url(JSON.stringify(header))}.${base64url(
    JSON.stringify(payload),
  )}`;

  const signature = crypto
    .createSign(SIGNING_ALGORITHMS[ecwConfig.assertionAlg])
    .update(signingInput)
    .sign(key);

  // NOTE: the assembled assertion is a live credential — never log it.
  return `${signingInput}.${base64url(signature)}`;
}

/** Test hook — drops the memoized key so tests can swap configs. */
export function __resetPrivateKeyCache(): void {
  privateKey = null;
}
