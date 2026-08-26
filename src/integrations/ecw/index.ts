// Barrel export for the ECW integration — import from '@/integrations/ecw'.
export { ecwClient } from './ecw.client';
export type { IEcwClient } from './ecw.client';
export { getAccessToken } from './ecw.auth';
export { createClientAssertion } from './ecw.client-assertion';
export { ecwConfig } from './ecw.config';
export type { EcwAssertionAlg } from './ecw.config';
export type { EcwPatient, EcwTokenResponse } from './ecw.types';
