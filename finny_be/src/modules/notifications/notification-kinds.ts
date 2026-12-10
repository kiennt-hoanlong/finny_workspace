export const ENotificationKind = {
  TemporaryPassword: 'TEMP_PASSWORD',
  TemporaryLock: 'TEMP_LOCK',
  TemporaryPasswordReissued: 'CONTROL_TEMP_PASSWORD_REISSUED',
  /** FIN-03 QT-24.4 c: a step of a code change request comes up. */
  PartnerCodeChangeTurn: 'PARTNER_CODE_CHANGE_TURN',
  /** FIN-03 QT-24.4 a, d: the step has waited "Số ngày nhắc lại" days more. */
  PartnerCodeChangeReminder: 'PARTNER_CODE_CHANGE_REMINDER',
  /**
   * FIN-03 UC 4.10 4a, QT-12 c, QT-13.6 a: to the submitter, the request was rejected by a person,
   * or because the partner was merged or deleted.
   */
  PartnerCodeChangeRejected: 'PARTNER_CODE_CHANGE_REJECTED',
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

/** A code change request, as its notices name it. */
export interface IPartnerCodeChangeNotice {
  oldCode: string;
  newCode: string;
  companyName: string;
  /** The page of the request, when the address of the web application is known. */
  link: string | null;
}

export interface IPartnerCodeChangeReminderNotice extends IPartnerCodeChangeNotice {
  waitedDays: number;
}

export interface IPartnerCodeChangeRejectedNotice extends IPartnerCodeChangeNotice {
  /** The approver's reason, or "Đối tác đã gộp vào DT00125", "Đối tác đã bị xóa". */
  reason: string;
}

/** What a stored notice of each kind carries. A temporary password is never among it. */
export interface INotificationPayloads {
  [ENotificationKind.TemporaryPassword]: { note: string };
  [ENotificationKind.TemporaryLock]: ITemporaryLockNotice;
  [ENotificationKind.TemporaryPasswordReissued]: ITemporaryPasswordReissuedNotice;
  [ENotificationKind.PartnerCodeChangeTurn]: IPartnerCodeChangeNotice;
  [ENotificationKind.PartnerCodeChangeReminder]: IPartnerCodeChangeReminderNotice;
  [ENotificationKind.PartnerCodeChangeRejected]: IPartnerCodeChangeRejectedNotice;
}
