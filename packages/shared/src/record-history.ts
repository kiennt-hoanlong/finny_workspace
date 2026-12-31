/**
 * The "change history" of one record (FIN-01 QT-34 e, Bảng 3.8): its audit log lines, newest first,
 * one row per changed field.
 */

export const ERecordHistoryChange = {
  Created: 'CREATED',
  /** One field changed: `field` says which. */
  Updated: 'UPDATED',
  /** A company stopped operating, or a department stopped being used. */
  Deactivated: 'DEACTIVATED',
  Reactivated: 'REACTIVATED',
  /** A company only: `after` is the file name. */
  EvidenceUploaded: 'EVIDENCE_UPLOADED',
  /** An employee record turned resigned at 00:00 after its last working day. */
  Resigned: 'RESIGNED',
  /** An employee record works again. */
  Rehired: 'REHIRED',
  /** A user account (FIN-01 UC 4.5): locked by hand, or by the system when its owner resigned. */
  Locked: 'LOCKED',
  EmergencyLocked: 'EMERGENCY_LOCKED',
  Unlocked: 'UNLOCKED',
  /** A user account: these three say that it happened, never a value (FIN-21 UC-03). */
  PasswordChanged: 'PASSWORD_CHANGED',
  TemporaryPasswordIssued: 'TEMPORARY_PASSWORD_ISSUED',
  TemporaryLockRemoved: 'TEMPORARY_LOCK_REMOVED',
  /** A user account (UC 4.9): `after` is the role, `companyName` where it is held. */
  RoleAssigned: 'ROLE_ASSIGNED',
  /** A user account: `before` is the role, `companyName` where it was held. */
  RoleRemoved: 'ROLE_REMOVED',
  /** A role (UC 4.11): `permissionCode` is the cell, `before` and `after` whether it is on. */
  PermissionChanged: 'PERMISSION_CHANGED',
} as const;

export type ERecordHistoryChange = (typeof ERecordHistoryChange)[keyof typeof ERecordHistoryChange];

export const ERecordHistoryField = {
  Name: 'NAME',
  ShortName: 'SHORT_NAME',
  TaxCode: 'TAX_CODE',
  Address: 'ADDRESS',
  Parent: 'PARENT',
  OwnershipRatio: 'OWNERSHIP_RATIO',
  ChiefAccountant: 'CHIEF_ACCOUNTANT',
  LegalRepresentative: 'LEGAL_REPRESENTATIVE',
  DualRoleAllowed: 'DUAL_ROLE_ALLOWED',
  Head: 'HEAD',
  // An employee record (FIN-01 Bảng 4.8). Personal numbers show their last four digits only.
  Code: 'CODE',
  Account: 'ACCOUNT',
  Department: 'DEPARTMENT',
  JobTitle: 'JOB_TITLE',
  Manager: 'MANAGER',
  CitizenId: 'CITIZEN_ID',
  PersonalTaxCode: 'PERSONAL_TAX_CODE',
  SocialInsuranceNo: 'SOCIAL_INSURANCE_NO',
  PayrollBank: 'PAYROLL_BANK',
  PayrollAccountNo: 'PAYROLL_ACCOUNT_NO',
  PayrollHolder: 'PAYROLL_HOLDER',
  HireDate: 'HIRE_DATE',
  ResignationDate: 'RESIGNATION_DATE',
  RehireDate: 'REHIRE_DATE',
  // An account of the chart (FIN-02 Bảng 4.2).
  NameEn: 'NAME_EN',
  TracksPartner: 'TRACKS_PARTNER',
  TracksForeignCurrency: 'TRACKS_FOREIGN_CURRENCY',
  RequiresEmployee: 'REQUIRES_EMPLOYEE',
  RequiresDepartment: 'REQUIRES_DEPARTMENT',
  RequiresProject: 'REQUIRES_PROJECT',
  RequiresExpenseItem: 'REQUIRES_EXPENSE_ITEM',
  RequiresCashSource: 'REQUIRES_CASH_SOURCE',
  ForeignMonetaryItem: 'FOREIGN_MONETARY_ITEM',
  PostingLocked: 'POSTING_LOCKED',
  ManualControlLevel: 'MANUAL_CONTROL_LEVEL',
  // A user account (FIN-01 Bảng 4.4).
  Email: 'EMAIL',
  Phone: 'PHONE',
  DefaultCompany: 'DEFAULT_COMPANY',
  // A role (FIN-01 Bảng 4.11e).
  Description: 'DESCRIPTION',
} as const;

export type ERecordHistoryField = (typeof ERecordHistoryField)[keyof typeof ERecordHistoryField];

/**
 * A value as shown. A related record is its name (a parent: `code · name`), read when the history
 * is; a role is its display name, with the original one in brackets when they differ (FIN-21,
 * "Giá trị trước và giá trị sau"); a ratio is written as in `ICompanyDetail.ownershipRatio`.
 * `null`: empty, or a record deleted since.
 */
export type TRecordHistoryValue = string | boolean | null;

export interface IRecordHistoryEntry {
  /** Unique in the answer: one log line can give several rows. */
  id: string;
  occurredAt: string;
  /** Who ran the command for a change no user made; `null` when the system acted on its own. */
  actorName: string | null;
  change: ERecordHistoryChange;
  /** Set exactly when `change` is `UPDATED`. */
  field: ERecordHistoryField | null;
  before: TRecordHistoryValue;
  /** For `CREATED`: `code · name` of the new record, `name · email` of a new user account. */
  after: TRecordHistoryValue;
  /**
   * For the `CREATED` row of a department: the name of the parent it was created under, as it is
   * now. `null` for every other row, a department created without a parent, or a parent deleted
   * since.
   */
  parentName: string | null;
  /**
   * A row of an account whose control level was raised with its parent (FIN-02 QT-81 c): the
   * parent's code, shown as "nâng theo 6417". `null` for every other row.
   */
  followedCode: string | null;
  /**
   * For a role assigned to or removed from a user: the company, by its name as it is now. `null`
   * for every other row.
   */
  companyName: string | null;
  /** For `PERMISSION_CHANGED`: the cell (`composePermissionCode`). `null` for every other row. */
  permissionCode: string | null;
}

/**
 * Query of a history: `from` and `to` are `YYYY-MM-DD`, both included, in Vietnam time. One left
 * out leaves that side open.
 */
export interface IRecordHistoryQuery {
  page?: number;
  limit?: number;
  from?: string;
  to?: string;
  /**
   * The `id` of the first row of the first page: rows written since are left out, so that the next
   * pages neither repeat nor skip one, and `total` stays the one of the first page.
   */
  upTo?: string;
}
