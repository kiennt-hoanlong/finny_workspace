import type { ILoginNotice, ISessionState, IUser } from '@finny/shared';

import type { TErrorTextKey } from '@/lib';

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

export interface ILoginErrorText {
  key: TLoginErrorKey;
  lockedUntil?: Date;
  /** With `auth.lockStarted`: how many wrong passwords started the lock. */
  failedAttempts?: number;
}

export interface IPasswordConfirmationErrorText {
  key: 'auth.confirmPassword.wrong' | 'auth.locked' | TErrorTextKey;
  lockedUntil?: Date;
}

export interface IChangePasswordErrorText {
  key:
    | 'auth.changePassword.currentWrong'
    | 'auth.changePassword.sameAsCurrent'
    | 'auth.changePassword.policy'
    | 'auth.locked'
    | TErrorTextKey;
  lockedUntil?: Date;
}

/** What `usePasswordConfirmation` hands to `ConfirmPasswordDialog`. */
export interface IConfirmPasswordDialogProps {
  isOpen: boolean;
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
