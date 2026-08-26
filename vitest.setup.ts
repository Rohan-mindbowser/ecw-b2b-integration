/**
 * Runs before the test files are imported. Provides dummy ECW config so the
 * env validation in `src/config/env.ts` passes without a real `.env`.
 */
process.env.NODE_ENV = 'test';
process.env.ECW_BASE_URL = 'https://ecw.test/api';
process.env.ECW_AUTH_URL = 'https://ecw.test/token';
process.env.ECW_CLIENT_ID = 'test-client-id';
process.env.ECW_CLIENT_SECRET = 'test-client-secret';
process.env.ECW_SCOPE = 'system/Patient.read';
