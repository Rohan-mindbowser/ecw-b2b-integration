import { Router } from 'express';
import { patientController } from '../controllers/patient.controller';

/**
 * Patient routes. Mounted at `/api/patients` in app.ts.
 * Routes only wire endpoints to controllers (+ any route-level middleware).
 */
const router = Router();

// GET /api/patients/:patientId
router.get('/:patientId', patientController.getPatient);

export const patientRoutes = router;
