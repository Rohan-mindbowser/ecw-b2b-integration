import type { Request, Response } from 'express';
import type { ErrorResponse } from '@/shared/types/api-response.types';
import { HttpStatus } from '@/shared/constants/http-status';

/**
 * Catches any request that didn't match a registered route.
 * Registered AFTER all routes but BEFORE the error middleware.
 */
export function notFoundHandler(req: Request, res: Response): void {
  const body: ErrorResponse = {
    success: false,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  };
  res.status(HttpStatus.NOT_FOUND).json(body);
}
