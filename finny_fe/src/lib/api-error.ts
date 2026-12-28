import { apiErrorCodeForStatus, isApiErrorCode } from '@finny/shared';

import type { EApiErrorCode, IApiFieldError } from '@finny/shared';

const readField = (body: unknown, field: string): unknown =>
  typeof body === 'object' && body !== null && field in body
    ? (body as Record<string, unknown>)[field]
    : undefined;

const readStrings = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];

/** One entry of `fieldErrors`, or `null` when it is not in the contract shape. */
const readFieldError = (entry: unknown): IApiFieldError | null => {
  const field = readField(entry, 'field');
  const code = readField(entry, 'code');
  if (typeof field !== 'string' || !isApiErrorCode(code)) return null;
  return { field, code, mentions: readStrings(readField(entry, 'mentions')) };
};

const readFieldErrors = (body: unknown): IApiFieldError[] => {
  const entries = readField(body, 'fieldErrors');
  if (!Array.isArray(entries)) return [];
  return entries.map(readFieldError).filter((entry) => entry !== null);
};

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

  /** On `LOGIN_LOCK_STARTED`: how many wrong passwords in a row started the lock. */
  public readonly failedAttempts: number | undefined;

  /**
   * On `WORKING_COMPANY_CHANGED`: the API client found out which company the session moved to
   * (`getWorkingCompanyMove`), so the sentence can name it.
   */
  public get isMoveKnown(): boolean {
    return this.hasKnownMove;
  }

  private hasKnownMove = false;

  public readonly body: unknown;

  /** Every field of a form that breaks a business rule (`FIELDS_REJECTED`), all at once. */
  public readonly fieldErrors: IApiFieldError[];

  /** What the sentence of the refusal quotes (names or codes), for the codes that send it. */
  public readonly mentions: string[];

  /**
   * Everything that is wrong, for the codes that list it. What an entry holds depends on the code:
   * the feature that knows the code reads them with a schema (`readJournalIssues`).
   */
  public readonly details: unknown[];

  /**
   * The id both servers logged this request under, for the user to quote in a report. From the
   * body, or from the response header when the body is not ours (a proxy's error page).
   */
  public readonly requestId: string | undefined;

  constructor(status: number, message: string, body: unknown = null, requestId?: string | null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
    const code = readField(body, 'code');
    this.code = isApiErrorCode(code) ? code : apiErrorCodeForStatus(status);
    const retryAfterSeconds = readField(body, 'retryAfterSeconds');
    this.retryAfterSeconds = typeof retryAfterSeconds === 'number' ? retryAfterSeconds : undefined;
    this.fieldErrors = readFieldErrors(body);
    this.mentions = readStrings(readField(body, 'mentions'));
    const details = readField(body, 'details');
    this.details = Array.isArray(details) ? details : [];

    const failedAttempts = readField(body, 'failedAttempts');
    this.failedAttempts = typeof failedAttempts === 'number' ? failedAttempts : undefined;
    const ownRequestId = readField(body, 'requestId');
    this.requestId = typeof ownRequestId === 'string' ? ownRequestId : (requestId ?? undefined);
  }

  /** For the API client, once it found where the session went (`isMoveKnown`). */
  public noteKnownMove(): void {
    this.hasKnownMove = true;
  }
}

export const isApiError = (error: unknown, status?: number): error is ApiError =>
  error instanceof ApiError && (status === undefined || error.status === status);

/** True when the failure is one of `codes`. Prefer it to a status: several rules share one status. */
export const hasErrorCode = (error: unknown, ...codes: EApiErrorCode[]): error is ApiError =>
  error instanceof ApiError && codes.includes(error.code);

/** The fields a refused form names; none for any other failure. */
export const getFieldErrors = (error: unknown): IApiFieldError[] =>
  error instanceof ApiError ? error.fieldErrors : [];
