import type { Request, Response, NextFunction } from 'express';
import { ZodError } from 'zod';
import { isAxiosError } from 'axios';
import { AppError } from '@/shared/errors/app-error';
import { HttpStatus } from '@/shared/constants/http-status';
import type { ErrorResponse } from '@/shared/types/api-response.types';
import { env } from '@/config/env';

/**
 * Centralized error handler — the single place that turns any thrown error
 * into the standard `{ success: false, message }` envelope.
 *
 * Express identifies error middleware by its four-argument signature, so
 * `next` must stay in the list even though it is unused.
 */
export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  const { statusCode, message, details } = normalizeError(err);

  if (statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
    // Log server-side faults with the full error for debugging.
    console.error('[error]', err);
  }

  const body: ErrorResponse = {
    success: false,
    message,
    ...(details !== undefined ? { details } : {}),
  };

  // Never leak internal details/stack in production.
  if (env.NODE_ENV === 'production' && statusCode >= HttpStatus.INTERNAL_SERVER_ERROR) {
    body.message = 'Internal server error';
    delete body.details;
  }

  res.status(statusCode).json(body);
}

interface NormalizedError {
  statusCode: number;
  message: string;
  details?: unknown;
}

/** Map known error shapes to HTTP responses. */
function normalizeError(err: unknown): NormalizedError {
  // 1. Our own application errors already carry a status code.
  if (err instanceof AppError) {
    return { statusCode: err.statusCode, message: err.message, details: err.details };
  }

  // 2. Zod validation errors → 400.
  if (err instanceof ZodError) {
    return {
      statusCode: HttpStatus.BAD_REQUEST,
      message: 'Validation failed',
      details: err.issues.map((i) => ({ path: i.path.join('.'), message: i.message })),
    };
  }

  // 3. Raw Axios errors that escaped an integration layer → 502.
  if (isAxiosError(err)) {
    return {
      statusCode: HttpStatus.BAD_GATEWAY,
      message: 'Upstream request failed',
      details: env.NODE_ENV === 'development' ? err.response?.data : undefined,
    };
  }

  // 4. Anything else → 500.
  return {
    statusCode: HttpStatus.INTERNAL_SERVER_ERROR,
    message: err instanceof Error ? err.message : 'Unknown error',
  };
}
