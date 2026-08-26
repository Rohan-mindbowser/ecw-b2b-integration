import type { Request, Response, NextFunction } from 'express';
import { patientService } from '../services/patient.service';
import { sendSuccess } from '@/shared/utils/response.util';

/**
 * PatientController — thin HTTP adapter.
 * Extracts request data, calls the service, sends the response, and forwards
 * any error to the centralized error middleware via `next(err)`.
 * No business logic lives here.
 */
export const patientController = {
  async getPatient(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { patientId } = req.params;
      const patient = await patientService.getPatient(patientId);
      sendSuccess(res, patient);
    } catch (error) {
      next(error);
    }
  },
};
