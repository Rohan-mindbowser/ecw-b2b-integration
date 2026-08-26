import type { Response } from 'express';
import type { SuccessResponse } from '@/shared/types/api-response.types';

/**
 * Small helper so controllers never hand-build the success envelope.
 * Keeps every endpoint's response shape identical.
 */
export function sendSuccess<T>(res: Response, data: T, statusCode = 200): void {
  const body: SuccessResponse<T> = { success: true, data };
  res.status(statusCode).json(body);
}
