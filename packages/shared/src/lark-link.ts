import type { ILoginResult } from './auth';
import { ECompanyRole } from './permission';

/** FIN-04 "Nguồn liên kết": how a person's Lark account came to be linked. */
export const ELarkLinkSource = {
  /** The person confirmed it: the only source that may sign in without a password. */
  Self: 'SELF',
  /** Finny matched the login email when it sent a notice: used to send notices only. */
  EmailMatch: 'EMAIL_MATCH',
} as const;

export type ELarkLinkSource = (typeof ELarkLinkSource)[keyof typeof ELarkLinkSource];

/** Why a link is no longer the person's current one. */
export const ELarkLinkEndReason = {
  Changed: 'CHANGED',
  UnlinkedBySelf: 'UNLINKED_BY_SELF',
  UnlinkedByAdmin: 'UNLINKED_BY_ADMIN',
  /** Someone else linked the same Lark account (an email match, or the owner was locked). */
  TakenOver: 'TAKEN_OVER',
} as const;

export type ELarkLinkEndReason = (typeof ELarkLinkEndReason)[keyof typeof ELarkLinkEndReason];

export const LARK_ID_MAX_LENGTH = 100;
export const LARK_NAME_MAX_LENGTH = 100;

/**
 * FIN-04 "Cách đăng nhập theo vai trò": someone who holds at least one role, and only these two,
 * signs in through Lark without a password. Any other role, at any company, asks for it.
 */
export const LARK_SIGN_IN_ROLES: readonly string[] = [ECompanyRole.Requester, ECompanyRole.Manager];

export const canRolesSignInByLark = (roles: readonly string[]): boolean =>
  roles.length > 0 && roles.every((role) => LARK_SIGN_IN_ROLES.includes(role));

/** The page of "Liên kết tài khoản Lark", and the one Lark sends the person back to. */
export const LARK_LINK_PATH = '/lark-link';
export const LARK_LINK_RETURN_PATH = '/lark-link/return';

/** The Lark account a user is linked to, as their own screen and the user page show it. */
export interface ILarkLink {
  displayName: string;
  /** `null`: the Lark account has no email. */
  email: string | null;
  openId: string;
  source: ELarkLinkSource;
  /** The link may sign its owner in; their roles still decide whether it does. */
  canSignIn: boolean;
}

/**
 * FIN-04 "Đăng nhập lần kế tiếp sau khi tự liên kết": the link the person confirmed before this
 * login and after the one before it, which the home page tells once.
 */
export interface ILarkLinkNews {
  displayName: string;
  /** When the person confirmed the link. */
  at: string;
}

/** `GET /me/lark-link`. */
export interface ILarkLinkStatus {
  /** Whether the connection to Lark is set up: without it nothing can be linked (E1). */
  isLarkConnected: boolean;
  link: ILarkLink | null;
  /** `null`: the link is not new to this login, or there is none. */
  linkedSinceLastLogin: ILarkLinkNews | null;
}

/** `POST /me/lark-link/start`: where the browser goes next. */
export interface ILarkLinkStart {
  authorizeUrl: string;
}

/** What Lark sent back with the person (step 4 of UC-03). */
export interface ILarkLinkReturn {
  code: string;
  state: string;
}

/** The account Lark named, checked and waiting for the person to confirm (step 5). */
export interface ILarkLinkCandidate {
  /** Names this candidate when the person confirms. Works once, for ten minutes. */
  token: string;
  displayName: string;
  email: string | null;
  openId: string;
  /** The name of the other Lark account the person is linked to now, which this one replaces. */
  replacesDisplayName: string | null;
}

export interface ILarkLinkConfirmation {
  token: string;
}

export interface ILarkUnlinkRequest {
  /** "Đăng xuất Lark trên điện thoại". */
  shouldLogoutPhones?: boolean;
}

/** `null`: signing out of the phones was not asked for. `false`: asked, and Lark did not do it (E12). */
export interface ILarkUnlinkResult {
  hasLoggedOutPhones: boolean | null;
}

/** How opening Finny inside Lark ended (FIN-04 UC-04, steps 2 and 3). */
export const ELarkOpenOutcome = {
  /** A session was open, and Lark is open as its user: nothing changes. */
  Continued: 'CONTINUED',
  /** Finny signed the person in without a password. */
  SignedIn: 'SIGNED_IN',
  /** The login screen: this person types their password. */
  PasswordNeeded: 'PASSWORD_NEEDED',
} as const;

export type ELarkOpenOutcome = (typeof ELarkOpenOutcome)[keyof typeof ELarkOpenOutcome];

/** The line under "Đăng nhập" on the login screen inside Lark (UC-04 A2). */
export const ELarkLoginHint = {
  None: 'NONE',
  /** The Lark account is linked to nobody. */
  NotLinked: 'NOT_LINKED',
  /** It is linked, but its owner has not confirmed it, or not since the account was locked. */
  LinkUnconfirmed: 'LINK_UNCONFIRMED',
} as const;

export type ELarkLoginHint = (typeof ELarkLoginHint)[keyof typeof ELarkLoginHint];

/**
 * `GET /auth/lark/app`: the app of Finny on Lark, which a page opened inside Lark names when it
 * asks Lark who has it open. `null`: Lark is not connected.
 */
export interface ILarkApp {
  appId: string | null;
}

/** What the page sends when it opens inside Lark. */
export interface ILarkOpenRequest {
  /** The one-time code Lark gave the page; left out when Lark gave none. */
  code?: string;
}

/**
 * What the login that follows sends along, so that the session records which Lark account had
 * Finny open. Works for an hour.
 */
export const LARK_TICKET_MAX_LENGTH = 200;

export type TLarkOpenResult =
  | { outcome: typeof ELarkOpenOutcome.Continued }
  | { outcome: typeof ELarkOpenOutcome.SignedIn; login: ILoginResult }
  | {
      outcome: typeof ELarkOpenOutcome.PasswordNeeded;
      hint: ELarkLoginHint;
      /** Sent with the login that follows; `null` when Lark did not say who has Finny open. */
      ticket: string | null;
      /** A session was open as someone else and has ended: the page forgets it. */
      hasEndedSession: boolean;
    };
