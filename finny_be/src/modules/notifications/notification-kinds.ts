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
  /** FIN-03 QT-32 b: to every CEO, a merge of partners was confirmed. */
  PartnerMergedControl: 'CONTROL_PARTNER_MERGED',
  /** FIN-03 QT-32 b: to every CEO, a partner's code change took effect. */
  PartnerCodeChangedControl: 'CONTROL_PARTNER_CODE_CHANGED',
  /** FIN-03 QT-13.7 c: to the chief accountants of the companies named, merge the pair in MISA too. */
  PartnerMergeMisaReminder: 'PARTNER_MERGE_MISA_REMINDER',
  /** FIN-03 QT-25 d: to the submitter and those chief accountants, change the code in MISA too. */
  PartnerCodeChangeMisaReminder: 'PARTNER_CODE_CHANGE_MISA_REMINDER',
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

/**
 * QT-32 c, d: who, when, which partners, what; never an amount, an ID number or a full account
 * number. An account moved is its bank and its last 4 digits.
 */
export interface IPartnerMergedControlNotice {
  actorName: string;
  mergedAt: string;
  /** Object types written out, not interfaces: a payload is stored as JSON. */
  merged: { code: string; name: string };
  kept: { code: string; name: string };
  movedAccounts: { bank: string; lastDigits: string }[];
  /**
   * QT-13.7 b: set when the two partners had different tax codes or ID numbers. The notice is
   * marked apart and only says that there is a verification note, with the page of the merge: the
   * note itself is read in Finny alone (QT-32 c).
   */
  identityMismatch: { link: string | null } | null;
}

export interface IPartnerCodeChangedControlNotice {
  /** Who approved the last step. */
  actorName: string;
  changedAt: string;
  oldCode: string;
  newCode: string;
  partnerName: string;
  /** The company the request was sent at. */
  companyName: string;
}

/** The companies a MISA reminder names: MISA keeps one ledger a company (QT-25 d). */
interface IPartnerMisaReminderNotice {
  /** By name, as the screen that shows the reminder names them. */
  companyNames: string[];
  /** The page of the merge or of the request, when the address of the web application is known. */
  link: string | null;
}

/** FIN-03 QT-13.7 c: "Nhớ gộp bên MISA của Hoàn Long: DT00131 vào DT00125". */
export interface IPartnerMergeMisaReminderNotice extends IPartnerMisaReminderNotice {
  mergedCode: string;
  keptCode: string;
}

/** FIN-03 QT-25 d: "Nhớ đổi mã này bên MISA của Hoàn Long: DT00126 thành DT00200". */
export interface IPartnerCodeChangeMisaReminderNotice extends IPartnerMisaReminderNotice {
  oldCode: string;
  newCode: string;
}

/** What a stored notice of each kind carries. A temporary password is never among it. */
export interface INotificationPayloads {
  [ENotificationKind.TemporaryPassword]: { note: string };
  [ENotificationKind.TemporaryLock]: ITemporaryLockNotice;
  [ENotificationKind.TemporaryPasswordReissued]: ITemporaryPasswordReissuedNotice;
  [ENotificationKind.PartnerCodeChangeTurn]: IPartnerCodeChangeNotice;
  [ENotificationKind.PartnerCodeChangeReminder]: IPartnerCodeChangeReminderNotice;
  [ENotificationKind.PartnerCodeChangeRejected]: IPartnerCodeChangeRejectedNotice;
  [ENotificationKind.PartnerMergedControl]: IPartnerMergedControlNotice;
  [ENotificationKind.PartnerCodeChangedControl]: IPartnerCodeChangedControlNotice;
  [ENotificationKind.PartnerMergeMisaReminder]: IPartnerMergeMisaReminderNotice;
  [ENotificationKind.PartnerCodeChangeMisaReminder]: IPartnerCodeChangeMisaReminderNotice;
}
