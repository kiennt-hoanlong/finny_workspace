export const ENotificationKind = {
  TemporaryPassword: 'TEMP_PASSWORD',
  TemporaryLock: 'TEMP_LOCK',
  TemporaryPasswordReissued: 'CONTROL_TEMP_PASSWORD_REISSUED',
  PasswordChanged: 'PASSWORD_CHANGED',
} as const;

export type TNotificationKind = (typeof ENotificationKind)[keyof typeof ENotificationKind];

export interface ITemporaryLockNotice {
  email: string;
  ip: string;
  maxAttempts: number;
  lockedAt: string;
  lockedUntil: string;
}

export interface ITemporaryPasswordReissuedNotice {
  actor: string;
  accountName: string;
  at: string;
}

export interface IPasswordChangedNotice {
  at: string;
}

/** What a stored notice of each kind carries. A temporary password is never among it. */
export interface INotificationPayloads {
  [ENotificationKind.TemporaryPassword]: { note: string };
  [ENotificationKind.TemporaryLock]: ITemporaryLockNotice;
  [ENotificationKind.TemporaryPasswordReissued]: ITemporaryPasswordReissuedNotice;
  [ENotificationKind.PasswordChanged]: IPasswordChangedNotice;
}
