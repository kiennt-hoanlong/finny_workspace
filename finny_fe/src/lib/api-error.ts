import { apiErrorCodeForStatus, isApiErrorCode } from '@finny/shared';

import type { EApiErrorCode } from '@finny/shared';

const readField = (body: unknown, field: string): unknown =>
  typeof body === 'object' && body !== null && field in body
    ? (body as Record<string, unknown>)[field]
    : undefined;

/**
 * A failed response. `code` says why, and is what callers branch on: the backend and this app's
 * server both send it (`IApiErrorResponse`). A body without one (a proxy's error page) gets the
 * code its status implies.
 */
export class ApiError extends Error {
  public readonly status: number;

  public readonly code: EApiErrorCode;

  /** On a 429 that knows when it ends. */
  public readonly retryAfterSeconds: number | undefined;

  public readonly body: unknown;

  constructor(status: number, message: string, body: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    const code = readField(body, 'code');
    this.code = isApiErrorCode(code) ? code : apiErrorCodeForStatus(status);
    const retryAfterSeconds = readField(body, 'retryAfterSeconds');
    this.retryAfterSeconds = typeof retryAfterSeconds === 'number' ? retryAfterSeconds : undefined;
  }
}

export const isApiError = (error: unknown, status?: number): error is ApiError =>
  error instanceof ApiError && (status === undefined || error.status === status);

/** True when the failure is one of `codes`. Prefer it to a status: several rules share one status. */
export const hasErrorCode = (error: unknown, ...codes: EApiErrorCode[]): error is ApiError =>
  error instanceof ApiError && codes.includes(error.code);
