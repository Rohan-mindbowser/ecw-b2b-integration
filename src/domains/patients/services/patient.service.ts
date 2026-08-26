import { ecwClient, type IEcwClient, type EcwPatient } from '@/integrations/ecw';
import { BadRequestError } from '@/shared/errors/app-error';
import type { Patient } from '../types/patient.types';

/**
 * PatientService — business logic for the patients domain.
 *
 *   • Validates input.
 *   • Delegates the actual HTTP call to the EcwClient (never touches Axios).
 *   • Maps the raw ECW resource into our internal `Patient` shape.
 *
 * The EcwClient is injected via the constructor (defaulting to the shared
 * singleton) so tests can pass a mock without any module-level patching.
 */
export class PatientService {
  constructor(private readonly ecw: IEcwClient = ecwClient) {}

  async getPatient(patientId: string): Promise<Patient> {
    if (!patientId || patientId.trim().length === 0) {
      throw new BadRequestError('patientId is required');
    }

    const raw = await this.ecw.getPatient(patientId.trim());
    return this.toPatient(raw);
  }

  /** Anti-corruption mapping: raw ECW resource → internal Patient. */
  private toPatient(raw: EcwPatient): Patient {
    const primaryName = raw.name?.[0];
    const firstName = primaryName?.given?.join(' ') ?? '';
    const lastName = primaryName?.family ?? '';

    return {
      id: raw.id,
      firstName,
      lastName,
      fullName: `${firstName} ${lastName}`.trim(),
      gender: raw.gender ?? null,
      dateOfBirth: raw.birthDate ?? null,
    };
  }
}

/** Shared singleton for controllers/routes. */
export const patientService = new PatientService();
