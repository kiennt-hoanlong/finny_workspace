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
} as const;

export type ERecordHistoryField = (typeof ERecordHistoryField)[keyof typeof ERecordHistoryField];

/**
 * A value as shown. A related record is its name (a parent: `code · name`), read when the history
 * is; a ratio is written as in `ICompanyDetail.ownershipRatio`. `null`: empty, or a record deleted
 * since.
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
  /** For `CREATED`: `code · name` of the new record. */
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
}
