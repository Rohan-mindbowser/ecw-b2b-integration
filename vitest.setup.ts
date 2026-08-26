import { generateKeyPairSync } from 'node:crypto';

/**
 * Runs before the test files are imported. Provides dummy ECW config so the
 * env validation in `src/config/env.ts` passes without a real `.env`.
 *
 * The signing key is generated fresh per run: tests must never depend on (or
 * sign with) a developer's real key, and no key material belongs in the repo.
 */
const { privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });

process.env.NODE_ENV = 'test';
process.env.ECW_BASE_URL = 'https://ecw.test/api';
process.env.ECW_AUTH_URL = 'https://ecw.test/token';
process.env.ECW_CLIENT_ID = 'test-client-id';
process.env.ECW_PRIVATE_KEY = privateKey.export({ type: 'pkcs8', format: 'pem' }).toString();
process.env.ECW_KID = 'test-kid';
process.env.ECW_SCOPE = 'system/Patient.read';
