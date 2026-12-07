/** User as returned by the backend's GET /auth/me (and the login response). */
export interface IAuthUser {
  id: string;
  name: string;
  email: string;
  role: string;
}

/** What the browser gets back from login: tokens stay in httpOnly cookies. */
export interface ILoginResponse {
  user: IAuthUser;
}

export interface ITokenPair {
  accessToken: string;
  refreshToken: string;
}

export type TAuthError = 'auth.invalidInput' | 'auth.invalidCredentials';
