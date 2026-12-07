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
  /** On a 429 that knows when it ends. Also sent as the `Retry-After` header. */
  retryAfterSeconds?: number;
  path: string;
  timestamp: string;
  requestId?: string;
}
