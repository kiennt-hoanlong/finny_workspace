import { CONFIRM_PASSWORD_HEADER, encodeConfirmPassword, REQUEST_ID_HEADER } from '@finny/shared';

import { ApiContractError } from './api-contract-error';
import { ApiError } from './api-error';
import { rejectAsNetworkError } from './network-error';

import type { IApiResponse } from '@finny/shared';
import type { z } from 'zod';

const parseBody = async (response: Response): Promise<unknown> => {
  const text = await response.text().catch(rejectAsNetworkError);
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return text;
  }
};

/** The backend wraps every success in `IApiResponse` (`meta` is set on a paginated list). */
const isEnvelope = (body: unknown): body is IApiResponse<unknown> =>
  typeof body === 'object' &&
  body !== null &&
  'success' in body &&
  body.success === true &&
  'data' in body;

const unwrap = (body: unknown): unknown => {
  if (!isEnvelope(body)) return body;
  return body.meta === undefined ? body.data : { items: body.data, meta: body.meta };
};

/**
 * Reads a response: the body without its success envelope, or an ApiError. The result is
 * external data and still unchecked, hence `unknown`: parse it, or use `readResponseAs`.
 */
export const readResponse = async (response: Response): Promise<unknown> => {
  const body = await parseBody(response);
  if (!response.ok) {
    const requestId = response.headers.get(REQUEST_ID_HEADER);
    throw new ApiError(response.status, response.statusText, body, requestId);
  }
  return unwrap(body);
};

/** `readResponse`, then the check against `schema`. Fields the schema does not list are dropped. */
export const readResponseAs = async <TSchema extends z.ZodType>(
  response: Response,
  schema: TSchema,
): Promise<z.output<TSchema>> => {
  const parsed = schema.safeParse(await readResponse(response));
  if (!parsed.success) throw new ApiContractError(parsed.error);
  return parsed.data;
};

/** The bytes of a file. */
export const readBlob = async (response: Response): Promise<Blob> =>
  response.blob().catch(rejectAsNetworkError);

const decodeFileName = (encoded: string): string | null => {
  try {
    return decodeURIComponent(encoded);
  } catch {
    return null;
  }
};

/**
 * The name a response gives its file in `Content-Disposition`: the UTF-8 form (`filename*`), which
 * keeps accents, before the plain one. `null` when the header names no file.
 */
export const readFileName = (response: Response): string | null => {
  const header = response.headers.get('content-disposition') ?? '';
  const encoded = /filename\*\s*=\s*UTF-8''([^;\s]+)/i.exec(header)?.[1];
  const decoded = encoded ? decodeFileName(encoded) : null;
  if (decoded) return decoded;
  const plain = /filename\s*=\s*(?:"([^"]+)"|([^;\s"]+))/i.exec(header);
  return plain?.[1] ?? plain?.[2] ?? null;
};

/** A `FormData` body is left alone: `fetch` writes its type, with the boundary between the parts. */
export const withJsonHeaders = (init?: RequestInit): Headers => {
  const headers = new Headers(init?.headers);
  if (!headers.has('Content-Type') && !(init?.body instanceof FormData)) {
    headers.set('Content-Type', 'application/json');
  }
  return headers;
};

/** Headers of a request to a route that asks for the caller's own password again. */
export const composeConfirmPasswordHeaders = (password: string): Record<string, string> => ({
  [CONFIRM_PASSWORD_HEADER]: encodeConfirmPassword(password),
});
