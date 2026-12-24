import type { EApiErrorCode } from './api-error';

/**
 * Header that carries the id of a request: the frontend's server sends it to the backend, and
 * both answer with it. The same id is in `IApiErrorResponse.requestId` and in the logs.
 */
export const REQUEST_ID_HEADER = 'x-request-id';

/** Pagination block of a list response. */
export interface IPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/** Envelope of every successful response. `meta` is set on paginated lists, where `data` is the page. */
export interface IApiResponse<TData> {
  success: true;
  data: TData;
  meta?: IPaginationMeta;
}

/** A field of a form that breaks a business rule. */
export interface IApiFieldError {
  /** The key of the field in the request body, such as `code` or `parentId`. */
  field: string;
  code: EApiErrorCode;
  /** What the message quotes, such as the company that already holds a tax code. May be empty. */
  mentions: string[];
}

/**
 * One of the things wrong with what was sent, when a refusal names them all at once. Each refusal
 * that lists details says in the comment of its code what else an entry holds (`IJournalIssue`).
 */
export interface IApiErrorDetail {
  /** Which rule, out of the codes of that refusal: not an `EApiErrorCode`. */
  code: string;
}

/** Envelope of every failed response, from the backend and from the frontend's own server. */
export interface IApiErrorResponse {
  success: false;
  statusCode: number;
  /** What went wrong, for code to branch on. */
  code: EApiErrorCode;
  /** English text for logs and developers. Not shown to users. */
  message: string;
  /** One entry per rejected field, when `code` is `VALIDATION_FAILED`. */
  errors?: string[];
  /**
   * Every field that breaks a business rule, when `code` is `FIELDS_REJECTED`; beside the first one
   * of them on top, for the year and the dates of a fiscal year (FIN-02 UC 4.3 bước 5).
   */
  fieldErrors?: IApiFieldError[];
  /**
   * What the message of a refusal quotes (names or codes, in the order shown), for the codes whose
   * comment says so.
   */
  mentions?: string[];
  /** Everything that is wrong, all at once, for the codes whose comment says so. */
  details?: IApiErrorDetail[];
  /** On a 429 that knows when it ends. Also sent as the `Retry-After` header. */
  retryAfterSeconds?: number;
  /** On `LOGIN_LOCK_STARTED`: how many wrong passwords in a row started the lock (FIN-01 QT-05). */
  failedAttempts?: number;
  path: string;
  timestamp: string;
  requestId?: string;
}
