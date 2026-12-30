import { EApiErrorCode } from '@finny/shared';

import { ApiContractError } from './api-contract-error';
import { hasErrorCode } from './api-error';
import { BACKEND_PROXY_PATH, BFF_AUTH_ENDPOINTS } from './endpoints';
import { readBlob, readFileName, readResponse, readResponseAs, withJsonHeaders } from './http';
import { rejectAsNetworkError } from './network-error';
import { ESessionRefresh, readSessionEnd, refreshSession, setSessionEnd } from './session-refresh';
import { isSessionOfOtherUser, withSessionUser } from './session-user';
import { learnWorkingCompanyMove, withWorkingCompany } from './working-company';

import type { z } from 'zod';

/**
 * How long the browser waits for this app's server. Above the server's own wait for the backend
 * (BACKEND_TIMEOUT_MS), so that its 504 arrives before this gives up.
 */
export const REQUEST_TIMEOUT_MS = 20_000;

/**
 * The same for a route this app's server gives the backend longer for (BACKEND_LONG_TIMEOUT_MS,
 * `isLongRunning` in `server/backend-proxy.ts`): the call passes it as `timeoutMs`.
 */
export const LONG_REQUEST_TIMEOUT_MS = 58_000;

export interface IApiRequestInit extends RequestInit {
  /**
   * How long this one call waits, for a route known to be slow (the upload of a large file).
   * Left out: REQUEST_TIMEOUT_MS. The call still ends, and is still never sent again.
   */
  timeoutMs?: number;
}

/**
 * Every request ends: after REQUEST_TIMEOUT_MS (or its own `timeoutMs`) it is aborted and rejects
 * with a `TimeoutError` (a `DOMException`). One that gets no answer rejects with a `NetworkError`.
 * A write that timed out may still have been carried out, so nothing here sends it again; a query
 * is retried by the query client like any other failure.
 */
const fetchInTime = async (url: string, request: IApiRequestInit): Promise<Response> => {
  const { timeoutMs = REQUEST_TIMEOUT_MS, ...init } = request;
  const headers = withJsonHeaders(init);
  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort(new DOMException('The request took too long', 'TimeoutError'));
  }, timeoutMs);
  // A caller's own signal (a query that was cancelled) still ends the request.
  const caller = init.signal;
  const abortWithCaller = (): void => controller.abort(caller?.reason);
  if (caller?.aborted) abortWithCaller();
  caller?.addEventListener('abort', abortWithCaller, { once: true });
  try {
    return await fetch(url, {
      ...init,
      headers,
      credentials: 'same-origin',
      signal: controller.signal,
    }).catch(rejectAsNetworkError);
  } finally {
    clearTimeout(timer);
    caller?.removeEventListener('abort', abortWithCaller);
  }
};

type TSessionListener = () => void;

const sessionEndListeners = new Set<TSessionListener>();
const passwordChangeListeners = new Set<TSessionListener>();
const resignedListeners = new Set<TSessionListener>();
const sessionUserListeners = new Set<TSessionListener>();

const listenWith =
  (listeners: Set<TSessionListener>) =>
  (listener: TSessionListener): (() => void) => {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  };

/**
 * Calls `listener` whenever the backend answers 401 and the server refuses to refresh the session:
 * the session, if there was one, has ended (`getSessionEnd` tells what is known of it). Not when
 * the refresh fails in any other way. Returns the function that stops listening.
 */
export const onSessionEnd = listenWith(sessionEndListeners);

/**
 * Calls `listener` whenever the backend refuses a request because the user is signed in with a
 * temporary password (FIN-01 UC 4.2, 1a). Returns the function that stops listening.
 */
export const onPasswordChangeRequired = listenWith(passwordChangeListeners);

/**
 * Calls `listener` whenever the backend refuses a request because the user has resigned at every
 * company (FIN-01 QT-43.4 e): only their own profile is left to them. Returns the function that
 * stops listening.
 */
export const onResignedProfileOnly = listenWith(resignedListeners);

/**
 * Calls `listener` whenever the server of this app refuses a request because the session of the
 * browser belongs to another user than the one this tab is open for: someone else has logged in, in
 * another tab. Returns the function that stops listening.
 */
export const onSessionUserChanged = listenWith(sessionUserListeners);

/**
 * Every request goes through here. It carries the user this tab is open for, and a refusal because
 * the session is of someone else is told to the `onSessionUserChanged` listeners here, whichever
 * call it answers: the refresh and the calls of `bffClient` included.
 */
const send = async (url: string, init: IApiRequestInit = {}): Promise<Response> => {
  const request = withSessionUser(init);
  const response = await fetchInTime(url, request);
  if (await isSessionOfOtherUser(response, request)) {
    sessionUserListeners.forEach((listener) => listener());
  }
  return response;
};

const requestRefresh = async (): Promise<Response> =>
  send(BFF_AUTH_ENDPOINTS.refresh, { method: 'POST', body: '{}' });

/**
 * Browser → this app's own server (login, logout). No refresh-and-retry.
 * The response is checked against `schema`, like every response: it is external data.
 */
export const bffClient = async <TSchema extends z.ZodType>(
  url: string,
  schema: TSchema,
  init?: RequestInit,
): Promise<z.output<TSchema>> => readResponseAs(await send(url, init), schema);

/**
 * Sends to the backend; on 401 refreshes the session once and sends again. A refresh that gets no
 * answer about the session rejects with that failure, not with the 401: the session may be live.
 */
const sendToBackend = async (path: string, init?: IApiRequestInit): Promise<Response> => {
  const url = `${BACKEND_PROXY_PATH}${path}`;
  const { timeoutMs, ...fetchInit } = init ?? {};
  // Both marks are taken once: sent again, the request is still of the same user and company.
  const request: IApiRequestInit = withSessionUser({
    ...withWorkingCompany(fetchInit),
    timeoutMs,
  });
  const first = await send(url, request);
  if (first.status !== 401) return first;

  const refresh = await refreshSession(requestRefresh);
  const last = refresh.outcome === ESessionRefresh.Renewed ? await send(url, request) : first;
  if (last.status === 401) {
    setSessionEnd(await readSessionEnd(last, refresh));
    sessionEndListeners.forEach((listener) => listener());
  }
  return last;
};

const LISTENERS_BY_CODE = [
  [EApiErrorCode.PasswordChangeRequired, passwordChangeListeners],
  [EApiErrorCode.ResignedProfileOnly, resignedListeners],
] as const;

/**
 * Tells whoever listens for the reason of a refusal, then lets the caller have it. A write refused
 * since another tab moved the session waits for the name of the company it moved to.
 */
const announceRefusal = async (error: unknown): Promise<never> => {
  if (hasErrorCode(error, EApiErrorCode.WorkingCompanyChanged)) {
    if (await learnWorkingCompanyMove()) error.noteKnownMove();
  }
  LISTENERS_BY_CODE.forEach(([code, listeners]) => {
    if (hasErrorCode(error, code)) listeners.forEach((listener) => listener());
  });
  throw error;
};

/**
 * Browser → backend, through the same-origin pass-through (`/api/backend/*`), which adds the
 * `Authorization: Bearer` header from the httpOnly cookie. On 401 it refreshes the session
 * once and retries, so an expired access token is invisible to callers. A 401 that remains is
 * also announced to the `onSessionEnd` listeners, a refusal for a temporary password to the
 * `onPasswordChangeRequired` ones and one for having resigned to the `onResignedProfileOnly` ones,
 * here and in the two file clients below. A write carries the working company of this
 * tab (`setWorkingCompanyReader`).
 */
export const apiClient = async <TSchema extends z.ZodType>(
  path: string,
  schema: TSchema,
  init?: IApiRequestInit,
): Promise<z.output<TSchema>> =>
  readResponseAs(await sendToBackend(path, init), schema).catch(announceRefusal);

/**
 * A file the backend serves (`GET`), such as an evidence file: its bytes as a Blob, with the
 * same session refresh as `apiClient`. A refusal rejects with the ApiError of its JSON body.
 */
export const apiFileClient = async (path: string): Promise<Blob> => {
  const response = await sendToBackend(path);
  if (!response.ok) await readResponse(response).catch(announceRefusal);
  return readBlob(response);
};

/** A file the backend wrote, under the name it gave it. */
export interface INamedFile {
  blob: Blob;
  fileName: string;
}

/**
 * A file the backend writes on request, such as an Excel export: its bytes, and the name its
 * `Content-Disposition` header gives it. Same session refresh as `apiClient`. A refusal rejects
 * with the ApiError of its JSON body, a file without a name with an ApiContractError.
 */
export const apiNamedFileClient = async (path: string, init?: RequestInit): Promise<INamedFile> => {
  const response = await sendToBackend(path, init);
  if (!response.ok) await readResponse(response).catch(announceRefusal);
  const fileName = readFileName(response);
  if (!fileName) throw new ApiContractError(new Error('The file has no name'));
  return { blob: await readBlob(response), fileName };
};
