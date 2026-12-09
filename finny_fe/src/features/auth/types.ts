import type { ILoginNotice, ISessionState, IUser } from '@finny/shared';

/** The signed-in user, as far as the browser needs it (login response and GET /auth/me). */
export type TAuthUser = Pick<IUser, 'id' | 'name' | 'email' | 'role'> & ISessionState;

/** What the browser gets back from login: tokens stay in httpOnly cookies. */
export interface ILoginResponse {
  user: TAuthUser;
  notice: ILoginNotice | null;
}

export type TLoginErrorKey =
  | 'auth.invalidCredentials'
  | 'auth.lockStarted'
  | 'auth.locked'
  | 'auth.accountLocked'
  | 'auth.accountLockedAdministrator'
  | 'auth.temporaryPasswordExpired'
  | 'auth.temporaryPasswordExpiredAdministrator'
  | 'auth.rateLimited'
  | 'auth.unavailable';

export interface ILoginErrorText {
  key: TLoginErrorKey;
  lockedUntil?: Date;
}
