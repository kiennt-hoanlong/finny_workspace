import { EUserRole } from '@finny/shared';

/**
 * The caller, as read from the access token. `role` is what it was when the token was issued:
 * a role change takes effect when that token expires (JWT_ACCESS_EXPIRES_IN).
 */
export interface IAuthUser {
  id: string;
  email: string;
  role: EUserRole;
}

export interface IJwtPayload {
  sub: string;
  email: string;
  role: EUserRole;
}
