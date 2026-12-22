export type ServiceErrorCode =
  | 'INVALID_CREDENTIALS'
  | 'EMAIL_EXISTS'
  | 'EMAIL_NOT_CONFIRMED'
  | 'EMAIL_CONFIRMATION_REQUIRED'
  | 'DUPLICATE_BOOKING'
  | 'SCHEDULE_CONFLICT'
  | 'SESSION_FULL'
  | 'SESSION_ENDED'
  | 'INVALID_STATUS'
  | 'TOO_FAR'
  | 'NOT_AUTHENTICATED'
  | 'VALIDATION'
  | 'NOT_FOUND'
  | 'NOT_CONFIGURED'
  | 'UNKNOWN';

/** Application-level error with a stable code so screens can show friendly messages. */
export class ServiceError extends Error {
  code: ServiceErrorCode;

  constructor(code: ServiceErrorCode, message: string) {
    super(message);
    this.name = 'ServiceError';
    this.code = code;
  }
}

export function getErrorMessage(error: unknown, fallback = 'Please try again.'): string {
  if (error instanceof ServiceError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
}
