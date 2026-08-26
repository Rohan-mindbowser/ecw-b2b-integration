import { describe, it, expect } from 'vitest';
import crypto from 'node:crypto';
import { createClientAssertion } from './ecw.client-assertion';
import { ecwConfig } from './ecw.config';

/** Decode one base64url JWT segment. */
const decode = (segment: string): Record<string, unknown> =>
  JSON.parse(Buffer.from(segment, 'base64url').toString('utf8'));

describe('createClientAssertion', () => {
  it('produces a three-segment JWT', () => {
    expect(createClientAssertion().split('.')).toHaveLength(3);
  });

  it('sets the SMART-recommended header, including the kid', () => {
    const [header] = createClientAssertion().split('.');
    expect(decode(header)).toEqual({ alg: 'RS384', typ: 'JWT', kid: 'test-kid' });
  });

  it('sets iss and sub to the client id, and aud to the token endpoint', () => {
    const [, payload] = createClientAssertion().split('.');
    const claims = decode(payload);
    expect(claims.iss).toBe(ecwConfig.clientId);
    expect(claims.sub).toBe(ecwConfig.clientId);
    expect(claims.aud).toBe(ecwConfig.authUrl);
  });

  it('honours an explicit audience override', () => {
    const [, payload] = createClientAssertion('https://other.test/token').split('.');
    expect(decode(payload).aud).toBe('https://other.test/token');
  });

  it('expires within the 5-minute cap the spec allows', () => {
    const [, payload] = createClientAssertion().split('.');
    const { exp, iat } = decode(payload) as { exp: number; iat: number };
    expect(exp - iat).toBeLessThanOrEqual(300);
    expect(exp).toBeGreaterThan(iat);
  });

  it('uses a unique jti per assertion so replays are detectable', () => {
    const first = decode(createClientAssertion().split('.')[1]).jti;
    const second = decode(createClientAssertion().split('.')[1]).jti;
    expect(first).not.toBe(second);
  });

  it('signs with the private key so the public key verifies it', () => {
    const [header, payload, signature] = createClientAssertion().split('.');
    const publicKey = crypto.createPublicKey(crypto.createPrivateKey(ecwConfig.privateKey));

    const verified = crypto
      .createVerify('RSA-SHA384')
      .update(`${header}.${payload}`)
      .verify(publicKey, Buffer.from(signature, 'base64url'));

    expect(verified).toBe(true);
  });

  it('does not verify against an unrelated key', () => {
    const [header, payload, signature] = createClientAssertion().split('.');
    const { publicKey } = crypto.generateKeyPairSync('rsa', { modulusLength: 2048 });

    const verified = crypto
      .createVerify('RSA-SHA384')
      .update(`${header}.${payload}`)
      .verify(publicKey, Buffer.from(signature, 'base64url'));

    expect(verified).toBe(false);
  });
});
