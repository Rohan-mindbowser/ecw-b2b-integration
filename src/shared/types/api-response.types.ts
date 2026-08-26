/**
 * Consistent API envelope used by every endpoint.
 * A response is either a success (with typed `data`) or an error (with a message).
 */
export interface SuccessResponse<T> {
  success: true;
  data: T;
}

export interface ErrorResponse {
  success: false;
  message: string;
  /** Optional machine/human-readable details (e.g. validation issues). */
  details?: unknown;
}

export type ApiResponse<T> = SuccessResponse<T> | ErrorResponse;
