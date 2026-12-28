import { EApiErrorCode } from '@finny/shared';

import { isApiError } from './api-error';
import { readResponse } from './http';

const UNAUTHORIZED = 401;

/** What is known of the end of a session, for the login page to say (FIN-01 UC 4.1, 6a). */
export interface ISessionEnd {
  /** The browser held a session, which the server refused. Not so for a visitor. */
  hadSession: boolean;
  /** The one reason the server tells: a role was given to the user, or taken away. */
  isRoleChange: boolean;
}

let sessionEnd: ISessionEnd = { hadSession: false, isRoleChange: false };

/** The end last announced. A listener of `onSessionEnd` reads it as it is called. */
export const getSessionEnd = (): ISessionEnd => sessionEnd;

/** To call right before the listeners, in the same turn: another end may be on its way. */
export const setSessionEnd = (end: ISessionEnd): void => {
  sessionEnd = end;
};

export const ESessionRefresh = {
  Renewed: 'RENEWED',
  /** The server refuses the session, or there is none. */
  Refused: 'REFUSED',
} as const;

export type TSessionRefresh =
  | { outcome: typeof ESessionRefresh.Renewed }
  | { outcome: typeof ESessionRefresh.Refused; code: EApiErrorCode };

/** The code of a refusal; `undefined` when its body is cut off. Reads the body. */
export const readRefusalCode = async (response: Response): Promise<EApiErrorCode | undefined> => {
  const error: unknown = await readResponse(response).catch((refusal: unknown) => refusal);
  return isApiError(error) ? error.code : undefined;
};

/**
 * What the two refusals tell of the end: the 401 of `response` and the refresh before it. Either
 * may give the reason, since an access token that ran out is told none. `response` is left unread,
 * for its caller.
 */
export const readSessionEnd = async (
  response: Response,
  refresh: TSessionRefresh,
): Promise<ISessionEnd> => {
  const isRenewed = refresh.outcome === ESessionRefresh.Renewed;
  const codes = [await readRefusalCode(response.clone()), isRenewed ? undefined : refresh.code];
  const isRoleChange = codes.includes(EApiErrorCode.SessionEndedByRoleChange);
  return {
    // To a browser that sent no session, this app's server answers the plain 401 instead.
    hadSession: isRenewed || isRoleChange || codes.includes(EApiErrorCode.InvalidRefreshToken),
    isRoleChange,
  };
};

/**
 * Only a 401 says that the session is over. Any other failure (429, 5xx, no connection, no answer
 * in time) says nothing of it, and rejects.
 */
const readRefresh = async (response: Response): Promise<TSessionRefresh> => {
  if (response.ok) return { outcome: ESessionRefresh.Renewed };
  // Rejects, as for any failed response.
  if (response.status !== UNAUTHORIZED) await readResponse(response);
  const code = (await readRefusalCode(response)) ?? EApiErrorCode.InvalidRefreshToken;
  return { outcome: ESessionRefresh.Refused, code };
};

let refreshInFlight: Promise<TSessionRefresh> | null = null;

/**
 * One refresh at a time: refresh tokens are single-use, so concurrent 401s share one rotation.
 * Tabs share the cookies, so they take turns (Web Locks, where the browser has it).
 */
export const refreshSession = async (
  requestRefresh: () => Promise<Response>,
): Promise<TSessionRefresh> => {
  const refresh = async (): Promise<TSessionRefresh> => readRefresh(await requestRefresh());
  const takeTurn = async (): Promise<TSessionRefresh> =>
    'locks' in navigator ? navigator.locks.request('auth-refresh', refresh) : refresh();
  const current =
    refreshInFlight ??
    takeTurn().finally(() => {
      refreshInFlight = null;
    });
  refreshInFlight = current;
  return current;
};
