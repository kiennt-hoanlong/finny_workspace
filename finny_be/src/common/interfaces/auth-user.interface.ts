import { EUserRole } from '@finny/shared';

/**
 * The caller of a request. Read from the database through the session named in the access token
 * (`SessionsService.findUser`), so the role is the current one and a session that has ended is
 * refused at once.
 */
export interface IAuthUser {
  id: string;
  email: string;
  role: EUserRole;
  mustChangePassword: boolean;
  /** `null` as well for someone who resigned everywhere, whatever the session was opened in. */
  activeCompanyId: string | null;
  /** FIN-01 QT-43.4: has employee records and every one of them has ended, as of this request. */
  hasResigned: boolean;
  /** The session the access token belongs to: what logging out ends. */
  sessionId: string;
}

/** Claims of both tokens. Who the user is and what they may do is looked up, not carried. */
export interface IJwtPayload {
  sub: string;
  /** Session id. */
  sid: string;
}
