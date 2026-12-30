import type { IUser } from './user';

/** Password length the API accepts. */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 128;

/** The login page of the web application: where a guest is sent, and what a mail points to. */
export const LOGIN_PATH = '/login';

/**
 * The id of the user a tab of the web application was opened for, on every request it sends. Only
 * the server of the web application reads it: it refuses the request when the cookies are someone
 * else's (`SESSION_USER_CHANGED`), and never passes it on.
 */
export const SESSION_USER_HEADER = 'x-session-user';

/** Returned by login and refresh. */
export interface ITokenPair {
  accessToken: string;
  refreshToken: string;
}

/**
 * The form an email address is stored and looked up in. Apply it wherever an address enters the
 * system; code past that point assumes it has been applied.
 */
export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export const EMAIL_MAX_LENGTH = 254;

/** Only the length is checked at login; the composition rules apply when a password is set. */
export const LOGIN_PASSWORD_MAX_LENGTH = 128;

export interface IWorkingCompany {
  id: string;
  code: string;
  name: string;
  /** What the company switcher and the sentences call it; `null`: the name is used. */
  shortName: string | null;
  isActive: boolean;
}

/** Why a login did not open in the user's default company. */
export const ELoginNotice = {
  NoActiveRole: 'NO_ACTIVE_ROLE',
  Resigned: 'RESIGNED',
  DefaultCompanyInactive: 'DEFAULT_COMPANY_INACTIVE',
  NoRoleAtDefaultCompany: 'NO_ROLE_AT_DEFAULT_COMPANY',
} as const;

export type ELoginNotice = (typeof ELoginNotice)[keyof typeof ELoginNotice];

export interface ILoginNotice {
  code: ELoginNotice;
  defaultCompanyName: string | null;
}

export interface ISessionState {
  activeCompany: IWorkingCompany | null;
  mustChangePassword: boolean;
  permissions: string[];
  /**
   * The cells held at Hoàn Long, whatever company the session works in: some data shared by the
   * group is changed with the right held there (FIN-02 QT-63 f). Without the cells an
   * administrator may not use, like `permissions` (FIN-01 QT-31.5); empty without a working company.
   */
  rootPermissions: string[];
  /**
   * Holds the Quản trị role at any company. FIN-03 refuses such a user every change to the
   * directory, whatever other role they hold, so `permissions` lists no write of FIN-03, and its
   * pages say why (FIN-03 §1, UC 4.2 1a).
   */
  isAdministrator: boolean;
  /**
   * Holds the Tổng giám đốc role at any company, and is active (FIN-01 QT-10a a, QT-10 b). The pages
   * open the list of users to such a user without the View cell of FIN-01, for the emergency lock
   * (QT-10a f). It only shows the way: the backend reads it again on every request.
   */
  isActiveDirector: boolean;
  /**
   * FIN-01 QT-43.4 e: resigned at every company while the account is still open. The session only
   * reads "my profile" and logs out; every other request is refused with `RESIGNED_PROFILE_ONLY`.
   */
  hasResigned: boolean;
}

/**
 * What the user of a session may do now, and at which company. A change of the matrix ends no session
 * (FIN-01 QT-33 d): a tab learns of it from `GET /auth/access`.
 */
export interface ISessionAccess extends Pick<
  ISessionState,
  'permissions' | 'rootPermissions' | 'isAdministrator' | 'isActiveDirector'
> {
  /** `null` while the session has no working company. */
  activeCompanyId: string | null;
}

/** The answer of `GET /auth/me` and the `user` of a login. */
export type TSessionUser = IUser & ISessionState;

export interface ILoginResult extends ITokenPair {
  user: TSessionUser;
  notice: ILoginNotice | null;
}
