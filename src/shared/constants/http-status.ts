/** Named HTTP status codes to avoid magic numbers across the codebase. */
export const HttpStatus = {
  OK: 200,
  CREATED: 201,
  BAD_REQUEST: 400,
  UNAUTHORIZED: 401,
  NOT_FOUND: 404,
  INTERNAL_SERVER_ERROR: 500,
  BAD_GATEWAY: 502,
} as const;

export type HttpStatusCode = (typeof HttpStatus)[keyof typeof HttpStatus];
