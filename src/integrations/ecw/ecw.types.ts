/**
 * Types describing the raw ECW API contract.
 * These model what ECW *sends us* — not the shape our domain exposes.
 *
 * NOTE: Field names below are placeholders modelled on a FHIR-style Patient
 * resource. Adjust them to the real ECW response once the spec is available.
 */

/** OAuth2 token endpoint response (client_credentials grant). */
export interface EcwTokenResponse {
  access_token: string;
  token_type: string;
  /** Lifetime in seconds. */
  expires_in: number;
  scope?: string;
}

/** A single human name entry (FHIR-style). */
export interface EcwHumanName {
  family?: string;
  given?: string[];
  use?: string;
}

/** Raw ECW Patient resource. */
export interface EcwPatient {
  id: string;
  name?: EcwHumanName[];
  gender?: string;
  birthDate?: string;
  active?: boolean;
}
