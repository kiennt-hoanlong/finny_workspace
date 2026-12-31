import type { ILoginNotice, ISessionAccess, ISessionState, IUser } from '@finny/shared';

import type { TErrorTextKey } from '@/lib';

import type { LOGIN_REASON_ROLE_CHANGED, LOGIN_REASON_SESSION_ENDED } from './config';
import type { TPasswordField } from './schemas';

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
  | 'auth.accountLockedResigned'
  | 'auth.temporaryPasswordExpired'
  | 'auth.temporaryPasswordExpiredAdministrator'
  | 'auth.rateLimited'
  | 'auth.unavailable';

export interface ILockText {
  key: 'auth.lockStarted' | 'auth.locked';
  lockedUntil: Date;
  /** With `auth.lockStarted`: how many wrong passwords started the lock. */
  failedAttempts?: number;
}

export interface ILoginErrorText extends Partial<Omit<ILockText, 'key'>> {
  key: TLoginErrorKey;
}

export interface IPasswordConfirmationErrorText extends Partial<Omit<ILockText, 'key'>> {
  key: 'auth.confirmPassword.wrong' | ILockText['key'] | TErrorTextKey;
}

export interface IChangePasswordErrorText extends Partial<Omit<ILockText, 'key'>> {
  key: ILockText['key'] | TErrorTextKey | 'error.unexpectedWithCode';
  /** With `error.unexpectedWithCode`: what the user quotes in a report. */
  code?: string;
}

/** A refusal of the server to say under the box it is about. */
export interface IPasswordFieldRefusal {
  field: TPasswordField;
  key:
    | 'auth.changePassword.currentWrong'
    | 'auth.changePassword.sameAsCurrent'
    | 'auth.changePassword.policy';
}

/** What `usePasswordConfirmation` hands to `ConfirmPasswordDialog`. */
export interface IConfirmPasswordDialogProps {
  isOpen: boolean;
  /** The deed the password is asked for, where the spec names the box after it. Left out: the common title. */
  title?: string;
  /**
   * The line under the title, naming the deed (FIN-02 mục 2.3 dòng 13): "<Việc> cần nhập lại mật
   * khẩu. Hãy nhập mật khẩu đang dùng của bạn". Left out: the common line.
   */
  description?: string;
  error: unknown;
  isPending: boolean;
  attemptedAt: number;
  onCancel: () => void;
  onConfirm: (password: string) => void;
}

/** What asking about the session on a navigation came to (FIN-01 UC 4.1, 6a). */
export const ESessionCheck = {
  Live: 'LIVE',
  /**
   * Refused: whoever listens to `onSessionEnd` is on the way to the login page. Or of another user
   * by now: `RequireAuth` covers the tab.
   */
  Ended: 'ENDED',
  /** Live, and limited to the profile: `useResignedSession` marks the session so. */
  Resigned: 'RESIGNED',
  /** No answer about the session: it stands as far as anyone knows. */
  Unknown: 'UNKNOWN',
} as const;

export type TSessionCheck =
  | {
      outcome: typeof ESessionCheck.Live;
      /** `null` when it could not be read: the tab keeps what it had. */
      access: ISessionAccess | null;
    }
  | { outcome: typeof ESessionCheck.Ended | typeof ESessionCheck.Resigned }
  | { outcome: typeof ESessionCheck.Unknown; error: unknown };

/**
 * What a tab remembers of a session that ended in it, until the next login: enough for the login
 * page to say so and to fill the email in again, whichever way leads there (FIN-01 UC 4.1, 6a).
 */
export interface ISessionEndNote {
  reason: typeof LOGIN_REASON_SESSION_ENDED | typeof LOGIN_REASON_ROLE_CHANGED;
  /** Empty when the tab never knew the user: the page was loaded after the session had ended. */
  email: string;
}

/** A page refused at the company another tab moved the session to. */
export interface ILostVisit {
  /** The `location.key` the page was open at. */
  visit: string;
  /** The permission codes the user holds at that company. */
  permissions: string[];
}
