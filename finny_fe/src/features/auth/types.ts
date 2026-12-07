import type { IUser } from '@finny/shared';

/** The signed-in user, as far as the browser needs it (login response and GET /auth/me). */
export type TAuthUser = Pick<IUser, 'id' | 'name' | 'email' | 'role'>;

/** What the browser gets back from login: tokens stay in httpOnly cookies. */
export interface ILoginResponse {
  user: TAuthUser;
}

export type TAuthError =
  | 'auth.invalidCredentials'
  | 'auth.invalidInput'
  | 'auth.locked'
  | 'auth.rateLimited'
  | 'auth.unavailable';
