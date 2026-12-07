export class ApiError extends Error {
  public readonly status: number;

  public readonly body: unknown;

  constructor(status: number, message: string, body: unknown = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.body = body;
  }
}

export const isApiError = (error: unknown, status?: number): error is ApiError =>
  error instanceof ApiError && (status === undefined || error.status === status);

const parseBody = async (response: Response): Promise<unknown> => {
  const text = await response.text();
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
};

/** The backend wraps every success in `{ success: true, data, meta? }` (`meta` = paginated list). */
const isEnvelope = (body: unknown): body is { success: true; data: unknown; meta?: unknown } =>
  typeof body === 'object' &&
  body !== null &&
  'success' in body &&
  body.success === true &&
  'data' in body;

const unwrap = (body: unknown): unknown => {
  if (!isEnvelope(body)) return body;
  return body.meta === undefined ? body.data : { items: body.data, meta: body.meta };
};

/** Parses a backend response (unwrapping its envelope) or throws ApiError with status and body. */
export const readResponse = async <TResponse>(response: Response): Promise<TResponse> => {
  const body = await parseBody(response);
  if (!response.ok) throw new ApiError(response.status, response.statusText, body);
  return unwrap(body) as TResponse;
};

export const withJsonHeaders = (init?: RequestInit): Headers => {
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  return headers;
};
