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

/** Envelope of every failed response. */
export interface IApiErrorResponse {
  success: false;
  statusCode: number;
  message: string;
  errors?: string[];
  retryAfterSeconds?: number;
  path: string;
  timestamp: string;
  requestId?: string;
}
