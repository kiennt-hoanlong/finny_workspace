import {
  CONFIRM_PASSWORD_HEADER,
  encodeConfirmPassword,
  WORKING_COMPANY_HEADER,
} from '@finny/shared';
import { z } from 'zod';

export interface IReply {
  status: number;
  /** `data` of a success envelope; `undefined` for an error or an empty body. */
  data: unknown;
  /** `code` of an error body. */
  code: string | undefined;
  body: unknown;
}

interface IRequestOptions {
  /** Access token sent as `Authorization: Bearer`. */
  token?: string;
  body?: unknown;
  /** Sent as `X-Forwarded-For`. */
  ip?: string;
  companyId?: string;
  confirmPassword?: string;
  headers?: Record<string, string>;
}

const replySchema = z.looseObject({ data: z.unknown().optional(), code: z.string().optional() });

/** `POST /files` (multipart): the one way a form uploads a file. */
export const uploadFile = async (
  baseUrl: string,
  token: string,
  fileName: string,
  bytes: Buffer,
): Promise<IReply> => {
  const body = new FormData();
  body.set('file', new Blob([new Uint8Array(bytes)]), fileName);
  const response = await fetch(`${baseUrl}/files`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${token}` },
    body,
  });
  const text = await response.text();
  const parsed: unknown = text ? JSON.parse(text) : undefined;
  const envelope = replySchema.safeParse(parsed);
  return {
    status: response.status,
    data: envelope.success ? envelope.data.data : undefined,
    code: envelope.success ? envelope.data.code : undefined,
    body: parsed,
  };
};

export interface IApi {
  get(path: string, options?: IRequestOptions): Promise<IReply>;
  post(path: string, options?: IRequestOptions): Promise<IReply>;
  patch(path: string, options?: IRequestOptions): Promise<IReply>;
  put(path: string, options?: IRequestOptions): Promise<IReply>;
  delete(path: string, options?: IRequestOptions): Promise<IReply>;
}

/** Calls the running application over HTTP, as the frontend server does. */
export const createApi = (baseUrl: string): IApi => {
  const request = async (
    method: string,
    path: string,
    { token, body, ip, companyId, confirmPassword, headers }: IRequestOptions = {},
  ): Promise<IReply> => {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      headers: {
        ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(ip ? { 'X-Forwarded-For': ip } : {}),
        ...(companyId ? { [WORKING_COMPANY_HEADER]: companyId } : {}),
        ...(confirmPassword === undefined
          ? {}
          : { [CONFIRM_PASSWORD_HEADER]: encodeConfirmPassword(confirmPassword) }),
        ...headers,
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    });
    const text = await response.text();
    const parsed: unknown = text ? JSON.parse(text) : undefined;
    const envelope = replySchema.safeParse(parsed);
    return {
      status: response.status,
      data: envelope.success ? envelope.data.data : undefined,
      code: envelope.success ? envelope.data.code : undefined,
      body: parsed,
    };
  };
  return {
    get: (path, options) => request('GET', path, options),
    post: (path, options) => request('POST', path, options),
    put: (path, options) => request('PUT', path, options),
    patch: (path, options) => request('PATCH', path, options),
    delete: (path, options) => request('DELETE', path, options),
  };
};
