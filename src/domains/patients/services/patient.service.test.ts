import { describe, it, expect, vi } from 'vitest';
import { PatientService } from './patient.service';
import type { IEcwClient, EcwPatient } from '@/integrations/ecw';
import { BadRequestError, NotFoundError } from '@/shared/errors/app-error';

/**
 * These tests demonstrate why constructor injection matters:
 * we pass a FAKE EcwClient, so no real HTTP (and no ECW token) is needed.
 */

/** Helper to build a mock EcwClient with a stubbed getPatient. */
function makeEcwMock(impl: IEcwClient['getPatient']): IEcwClient {
  return { getPatient: vi.fn(impl) };
}

const rawEcwPatient: EcwPatient = {
  id: '123',
  name: [{ given: ['Jane', 'A'], family: 'Doe' }],
  gender: 'female',
  birthDate: '1990-05-14',
};

describe('PatientService', () => {
  it('maps a raw ECW patient into the internal Patient shape', async () => {
    const ecw = makeEcwMock(async () => rawEcwPatient);
    const service = new PatientService(ecw);

    const patient = await service.getPatient('123');

    expect(patient).toEqual({
      id: '123',
      firstName: 'Jane A',
      lastName: 'Doe',
      fullName: 'Jane A Doe',
      gender: 'female',
      dateOfBirth: '1990-05-14',
    });
    expect(ecw.getPatient).toHaveBeenCalledWith('123');
  });

  it('throws BadRequestError when patientId is empty', async () => {
    const ecw = makeEcwMock(async () => rawEcwPatient);
    const service = new PatientService(ecw);

    await expect(service.getPatient('  ')).rejects.toBeInstanceOf(BadRequestError);
    expect(ecw.getPatient).not.toHaveBeenCalled();
  });

  it('propagates NotFoundError from the ECW client', async () => {
    const ecw = makeEcwMock(async () => {
      throw new NotFoundError("Patient '999' not found in ECW");
    });
    const service = new PatientService(ecw);

    await expect(service.getPatient('999')).rejects.toBeInstanceOf(NotFoundError);
  });
});
