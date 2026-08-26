import express, { type Express, type Request, type Response } from 'express';
import { patientRoutes } from '@/domains/patients';
import { requestLogger } from '@/middleware/request-logger.middleware';
import { notFoundHandler } from '@/middleware/not-found.middleware';
import { errorHandler } from '@/middleware/error.middleware';
import { sendSuccess } from '@/shared/utils/response.util';

/**
 * Builds and configures the Express application.
 * Kept separate from server startup so it can be imported directly in tests
 * (e.g. with supertest) without opening a port.
 */
export function createApp(): Express {
  const app = express();

  // ── Global middleware ─────────────────────────────
  app.use(express.json());
  app.use(requestLogger);

  // ── Health check ──────────────────────────────────
  app.get('/health', (_req: Request, res: Response) => {
    sendSuccess(res, { status: 'ok', timestamp: new Date().toISOString() });
  });

  // ── Domain routes ─────────────────────────────────
  app.use('/api/patients', patientRoutes);
  // Add future domains here, e.g. app.use('/api/appointments', appointmentRoutes);

  // ── Fallbacks (order matters: 404 before error handler) ──
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
