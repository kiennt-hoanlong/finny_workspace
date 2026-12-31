import type { IPaginationMeta } from './api-response';

/**
 * The "change history" of one record (FIN-01 QT-34 e, Bảng 3.8; FIN-21 UC-03): its audit log lines
 * that changed data, newest first. One line is one milestone, whatever the number of fields it
 * changed (decided by the owner, 31/12/2026).
 */

export const ERecordHistoryChange = {
  Created: 'CREATED',
  /** The record was deleted: `before` is its `code · name` (FIN-21 UC-03 A3). */
  Deleted: 'DELETED',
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
  /** A file link of the record (FIN-21 UC-03 step 1): `after` or `before` is the file name. */
  FileAttached: 'FILE_ATTACHED',
  FileEdited: 'FILE_EDITED',
  FileDetached: 'FILE_DETACHED',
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

/** One thing a milestone did: a field changed, or a change that names itself. */
export interface IRecordHistoryChange {
  change: ERecordHistoryChange;
  /** Set exactly when `change` is `UPDATED`. */
  field: ERecordHistoryField | null;
  before: TRecordHistoryValue;
  /** For `CREATED`: `code · name` of the new record, `name · email` of a new user account. */
  after: TRecordHistoryValue;
  /**
   * For the `CREATED` change of a department: the name of the parent it was created under, as it
   * is now. `null` otherwise, for a department created without a parent, or a parent deleted since.
   */
  parentName: string | null;
  /**
   * A change of an account whose control level was raised with its parent (FIN-02 QT-81 c): the
   * parent's code, shown as "nâng theo 6417". `null` otherwise.
   */
  followedCode: string | null;
  /** For a role assigned to or removed from a user: the company, by its name as it is now. */
  companyName: string | null;
  /** For `PERMISSION_CHANGED`: the cell (`composePermissionCode`). `null` otherwise. */
  permissionCode: string | null;
}

/** A row of the table that compares a milestone's values before and after (UC-03 step 3). */
export interface IRecordHistoryComparisonRow extends IRecordHistoryChange {
  /** The value differs between the two sides: the row is highlighted. */
  isChanged: boolean;
  /**
   * The name the audit line stores the value under, for a kind of record that has no table of
   * fields here: the screen names it. `null` when `field` or `change` names the row.
   */
  key: string | null;
}

/** One milestone of a history: one audit line that changed data. */
export interface IRecordHistoryEntry {
  /** The number of the audit line: unique, and newer lines have greater ones. */
  id: string;
  occurredAt: string;
  /** Who ran the command for a change no user made; `null` when the system acted on its own. */
  actorName: string | null;
  /** The action of the line (`EAuditAction`): it stays when the values are hidden. */
  action: string;
  /** What the line did, in the order of the record's form. Empty when the values are hidden. */
  changes: IRecordHistoryChange[];
  /** `null` when the values are hidden, or when the milestone holds no value to compare. */
  comparison: IRecordHistoryComparisonRow[] | null;
  /**
   * The viewer lacks the View cell of the module of the line, at the company of the line: the
   * screen says MSG-CHUNG-56 in place of the values (FIN-21 UC-03 E3).
   */
  isValueHidden: boolean;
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
   * The `id` of the first milestone of the first page: those written since are left out, so that the next
   * pages neither repeat nor skip one, and `total` stays the one of the first page.
   */
  upTo?: string;
}

/** Query of the history of the record an audit line is about (FIN-21 UC-02 step 6). */
export interface IAuditRecordHistoryQuery extends IRecordHistoryQuery {
  /** A value of `EAuditObjectType`: the kind of record of the line. */
  objectType: string;
  objectId: string;
}

/**
 * The history of a record as the access log opens it. A line about a part of a record (a role
 * assigned to a user, a cell of a role, a file) opens the history of the record it is part of,
 * which `objectType` and `objectId` name.
 */
export interface IAuditRecordHistory {
  objectType: string;
  objectId: string;
  /** The name of the record as it is now, or as its last line kept it; `null` when unknown. */
  objectLabel: string | null;
  /** The record is gone: there is no page of it to open any more (FIN-21 UC-03 A3). */
  isDeleted: boolean;
  items: IRecordHistoryEntry[];
  meta: IPaginationMeta;
}
