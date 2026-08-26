/**
 * Base application error. Carries an HTTP status code so the global error
 * middleware can translate any thrown error into a consistent HTTP response.
 *
 * `isOperational = true` marks expected errors (bad input, not found, upstream
 * failures) as opposed to programmer bugs.
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly isOperational: boolean;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 500, details?: unknown) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.isOperational = true;
    this.details = details;
    Error.captureStackTrace?.(this, this.constructor);
  }
}

/** 400 — client sent something invalid. */
export class BadRequestError extends AppError {
  constructor(message = 'Bad request', details?: unknown) {
    super(message, 400, details);
  }
}

/** 404 — resource does not exist. */
export class NotFoundError extends AppError {
  constructor(message = 'Resource not found', details?: unknown) {
    super(message, 404, details);
  }
}

/** 502 — an upstream/external system (e.g. ECW) failed. */
export class ExternalApiError extends AppError {
  constructor(message = 'External API error', details?: unknown) {
    super(message, 502, details);
  }
}
