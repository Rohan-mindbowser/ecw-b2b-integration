/**
 * The Patient shape our API exposes to *its* consumers.
 * Deliberately decoupled from the raw ECW resource so the external contract
 * can change without breaking our clients.
 */
export interface Patient {
  id: string;
  firstName: string;
  lastName: string;
  fullName: string;
  gender: string | null;
  dateOfBirth: string | null;
}
