/**
 * Machine-readable reason of a failed response. Clients branch on this, never on `message`
 * (English text meant for logs and developers).
 *
 * The first group is what the HTTP status alone says. The rest name one business rule each.
 */
export const EApiErrorCode = {
  BadRequest: 'BAD_REQUEST',
  ValidationFailed: 'VALIDATION_FAILED',
  Unauthenticated: 'UNAUTHENTICATED',
  Forbidden: 'FORBIDDEN',
  NotFound: 'NOT_FOUND',
  Conflict: 'CONFLICT',
  RateLimited: 'RATE_LIMITED',
  UpstreamUnavailable: 'UPSTREAM_UNAVAILABLE',
  Internal: 'INTERNAL_ERROR',

  InvalidCredentials: 'INVALID_CREDENTIALS',
  LoginLocked: 'LOGIN_LOCKED',
  InvalidRefreshToken: 'INVALID_REFRESH_TOKEN',
  EmailTaken: 'EMAIL_TAKEN',
  OtpInvalid: 'OTP_INVALID',
  OtpCooldown: 'OTP_COOLDOWN',
  CannotDeleteSelf: 'CANNOT_DELETE_SELF',
  LastAdmin: 'LAST_ADMIN',
} as const;

export type EApiErrorCode = (typeof EApiErrorCode)[keyof typeof EApiErrorCode];

const API_ERROR_CODES: ReadonlySet<string> = new Set(Object.values(EApiErrorCode));

export const isApiErrorCode = (value: unknown): value is EApiErrorCode =>
  typeof value === 'string' && API_ERROR_CODES.has(value);

const STATUS_CODES: Readonly<Record<number, EApiErrorCode>> = {
  400: EApiErrorCode.BadRequest,
  401: EApiErrorCode.Unauthenticated,
  403: EApiErrorCode.Forbidden,
  404: EApiErrorCode.NotFound,
  409: EApiErrorCode.Conflict,
  429: EApiErrorCode.RateLimited,
  502: EApiErrorCode.UpstreamUnavailable,
  503: EApiErrorCode.UpstreamUnavailable,
  504: EApiErrorCode.UpstreamUnavailable,
};

/** The code of an error that names no business rule: what its HTTP status says. */
export const apiErrorCodeForStatus = (statusCode: number): EApiErrorCode =>
  STATUS_CODES[statusCode] ??
  (statusCode >= 500 ? EApiErrorCode.Internal : EApiErrorCode.BadRequest);
