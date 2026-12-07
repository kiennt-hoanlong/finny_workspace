export interface IPaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface IApiResponse<T> {
  success: true;
  data: T;
  meta?: IPaginationMeta;
}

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
