import type {
  EAccountingPolicyKey,
  EControlSettingKey,
  ELedgerCheckType,
  EManualControlLevel,
  EPeriodLockConditionCode,
} from '@finny/shared';
import type { TAdminCommandJob } from '../../common/rules/admin-command-job';

export const ENotificationKind = {
  TemporaryPassword: 'TEMP_PASSWORD',
  TemporaryLock: 'TEMP_LOCK',
  /** FIN-01 QT-05b: many wrong passwords at login within an hour, over every IP address. */
  RepeatedWrongPasswords: 'REPEATED_WRONG_PASSWORDS',
  TemporaryPasswordReissued: 'CONTROL_TEMP_PASSWORD_REISSUED',
  PasswordChanged: 'PASSWORD_CHANGED',
  AccountCreated: 'CONTROL_ACCOUNT_CREATED',
  EmailChangedControl: 'CONTROL_EMAIL_CHANGED',
  AccountLockedControl: 'CONTROL_ACCOUNT_LOCKED',
  AccountUnlockedControl: 'CONTROL_ACCOUNT_UNLOCKED',
  EmergencyLockControl: 'CONTROL_EMERGENCY_LOCK',
  /** FIN-01 QT-48b d: to every CEO, the administration command did something under a document. */
  AdminCommandControl: 'CONTROL_ADMIN_COMMAND',
  TemporaryLockRemovedControl: 'CONTROL_TEMP_LOCK_REMOVED',
  NameChangedControl: 'CONTROL_NAME_CHANGED',
  EmailChanged: 'EMAIL_CHANGED',
  AccountLocked: 'ACCOUNT_LOCKED',
  RoleAssignedControl: 'CONTROL_ROLE_ASSIGNED',
  DualRolesAllowedControl: 'CONTROL_DUAL_ROLES_ALLOWED',
  DualRoleEvidenceUploadedControl: 'CONTROL_DUAL_ROLE_EVIDENCE_UPLOADED',
  CompanyOfficersChangedControl: 'CONTROL_COMPANY_OFFICERS_CHANGED',
  CompanyDeactivatedControl: 'CONTROL_COMPANY_DEACTIVATED',
  CompanyReactivatedControl: 'CONTROL_COMPANY_REACTIVATED',
  DepartmentHeadSetControl: 'CONTROL_DEPARTMENT_HEAD_SET',
  DepartmentHeadRemovedControl: 'CONTROL_DEPARTMENT_HEAD_REMOVED',
  /** FIN-01 Bảng 3.3c: to the administrators, a new head without the Manager role (3e, QT-26.1 c). */
  DepartmentHeadWithoutRole: 'DEPARTMENT_HEAD_WITHOUT_ROLE',
  DepartmentHrFlagSetControl: 'CONTROL_DEPARTMENT_HR_FLAG_SET',
  DepartmentHrFlagRemovedControl: 'CONTROL_DEPARTMENT_HR_FLAG_REMOVED',
  RoleRemovedControl: 'CONTROL_ROLE_REMOVED',
  RoleCellsSwitchedOnControl: 'CONTROL_ROLE_CELLS_SWITCHED_ON',
  RoleRenamedControl: 'CONTROL_ROLE_RENAMED',
  SessionEndedControl: 'CONTROL_SESSION_ENDED',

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
  /** FIN-03 QT-27.3, QT-32 b: a bank account of a partner with posted entries. */
  PartnerBankAccountControl: 'CONTROL_PARTNER_BANK_ACCOUNT',
  /** FIN-03 QT-13.7 c: to the chief accountants of the companies named, merge the pair in MISA too. */
  PartnerMergeMisaReminder: 'PARTNER_MERGE_MISA_REMINDER',
  /** FIN-03 QT-25 d: to the submitter and those chief accountants, change the code in MISA too. */
  PartnerCodeChangeMisaReminder: 'PARTNER_CODE_CHANGE_MISA_REMINDER',
  /** FIN-02 QT-84, Bảng 3.1 row 9: an account's manual control level changed. */
  AccountControlLevelChanged: 'CONTROL_ACCOUNT_LEVEL_CHANGED',
  /** FIN-02 QT-84, QT-87 a, Bảng 3.1 row 26: the issue date of a year's statements, first filled. */
  FsIssuedOnFilledControl: 'CONTROL_FS_ISSUED_ON_FILLED',
  PayrollAccountChanged: 'PAYROLL_ACCOUNT_CHANGED',
  ResignationRecorded: 'RESIGNATION_RECORDED',
  ResignationControl: 'CONTROL_RESIGNATION',
  /** A resignation recorded while an advance is not settled (FIN-01 QT-23.3 c). */
  LeaverAdvance: 'LEAVER_ADVANCE',
  /** A resignation date taken back as a mistake (FIN-01 QT-23.4a d). */
  ResignationMistaken: 'RESIGNATION_MISTAKEN',
  PayrollAccountDuplicateControl: 'CONTROL_PAYROLL_ACCOUNT_DUPLICATE',
  CompanyLostLastHolderControl: 'CONTROL_COMPANY_LOST_LAST_HOLDER',
  JobFailed: 'JOB_FAILED',
  MonthlyReport: 'MONTHLY_REPORT',
  /** FIN-13 Bảng 3.1 row 3: to the CEO, a person reversed a posted entry (QT-71 a). */
  JournalReversedControl: 'CONTROL_JOURNAL_REVERSED',
  /** FIN-13 Bảng 3.1 row 10: to the CEO, a run found balances the ledger does not confirm. */
  ReconciliationDiscrepancyControl: 'CONTROL_RECONCILIATION_DISCREPANCY',
  /** FIN-13 Bảng 3.1 row 15: the same, to everyone who may resolve them at the company. */
  ReconciliationDiscrepancy: 'RECONCILIATION_DISCREPANCY',
  /** FIN-13 Bảng 3.1 row 11: to the CEO, someone marked a discrepancy resolved. */
  DiscrepancyResolvedControl: 'CONTROL_DISCREPANCY_RESOLVED',
  /** FIN-13 Bảng 3.1 row 12: to the CEO, the balances were made again from the ledger. */
  BalanceRecalculatedControl: 'CONTROL_BALANCE_RECALCULATED',
  /** FIN-13 Bảng 3.1 row 13: to the CEO, the books were changed outside Finny. */
  LedgerTamperControl: 'CONTROL_LEDGER_TAMPER_DETECTED',
  /** FIN-13 Bảng 3.1 row 17: the same to the administrators, without an entry or a figure. */
  LedgerTamperAdmin: 'LEDGER_TAMPER_ADMIN_NOTICE',
  /** FIN-13 Bảng 3.1 row 18: to the chief accountant, a run stopped half-way. */
  ReconciliationRunFailed: 'RECONCILIATION_RUN_FAILED',

  /** FIN-21 Bảng 3.1 dòng 1: a change waits for the decider (QT-38.1). */
  ApprovalRequestedControl: 'CONTROL_APPROVAL_REQUESTED',
  /** FIN-21 Bảng 3.1 dòng 2: it still waits (QT-38.2). */
  ApprovalReminderControl: 'CONTROL_APPROVAL_REMINDER',
  /** FIN-21 Bảng 3.1 dòng 8: to the requester, the decision (QT-37.9). */
  ApprovalDecided: 'APPROVAL_DECIDED',
  /** FIN-02 Bảng 3.1 dòng 11: a cash source was edited (QT-59 h). */
  CashSourceChangedControl: 'CONTROL_CASH_SOURCE_CHANGED',
  /** FIN-02 Bảng 3.1 dòng 20: to the new custodian (QT-80 g). */
  CashSourceCustodianAssigned: 'CASH_SOURCE_CUSTODIAN_ASSIGNED',
  /** FIN-02 Bảng 3.1 dòng 21: to the former custodian. */
  CashSourceCustodianReleased: 'CASH_SOURCE_CUSTODIAN_RELEASED',
  /** FIN-02 Bảng 3.1 dòng 28: to who asked for the change, the source was stopped (QT-59 n). */
  CashSourceCustodianChangeExpired: 'CASH_SOURCE_CUSTODIAN_CHANGE_EXPIRED',
  /** FIN-02 Bảng 3.1 dòng 22: to the custodian, the maximum cash balance changed. */
  CashSourceMaxBalanceChanged: 'CASH_SOURCE_MAX_BALANCE_CHANGED',
  /** FIN-01 Bảng 3.3c dòng 3: to the administrators, a custodian lost a role (QT-37.3 b). */
  CustodianRoleRemoved: 'CUSTODIAN_ROLE_REMOVED',
  /** FIN-01 Bảng 3.3c dòng 4: to those who may change the custodian (QT-37.3 d). */
  CustodianIneligible: 'CUSTODIAN_INELIGIBLE',
  /** FIN-02 Bảng 3.1 dòng 24: a policy choice left the value by law (QT-84 a). */
  PolicyChangedControl: 'CONTROL_POLICY_CHANGED',
  /** FIN-02 Bảng 3.1 dòng 8: a control parameter changed at once (QT-82 f, g). */
  ControlSettingChangedControl: 'CONTROL_SETTING_CHANGED',
  /** FIN-02 Bảng 3.1 dòng 14: a CEO option changed (QT-84 b, QT-88 d). */
  CeoOptionChangedControl: 'CONTROL_CEO_OPTION_CHANGED',
  /** FIN-02 Bảng 3.1 dòng 10: an account's posting lock lifted on a regulation (QT-11 c). */
  AccountPostingUnlockedControl: 'CONTROL_ACCOUNT_POSTING_UNLOCKED',
  /** FIN-02 Bảng 3.1 dòng 1, 2: a period locked, with its hash and what changed since its last lock. */
  PeriodLockedControl: 'CONTROL_PERIOD_LOCKED',
  /** FIN-02 Bảng 3.1 dòng 3: a period reopened at once (QT-20.1 e, QT-84 f). */
  PeriodReopenedControl: 'CONTROL_PERIOD_REOPENED',
  /** FIN-02 Bảng 3.1 dòng 4, issue #37 "Chưa có FIN-21": "Kiểm tra sổ" found the books changed. */
  PeriodLedgerMismatchControl: 'CONTROL_PERIOD_LEDGER_MISMATCH',
  /** FIN-02 Bảng 3.1 dòng 5: a period past its lock deadline, every week (QT-86 b). */
  PeriodLockOverdueControl: 'CONTROL_PERIOD_LOCK_OVERDUE',
  /** FIN-02 Bảng 3.1 dòng 6: a year's statements not filed in time, every week (QT-87 e). */
  FsIssueOverdueControl: 'CONTROL_FS_ISSUE_OVERDUE',
  /** FIN-02 Bảng 3.1 dòng 18: to the requester, the reopen request expired (QT-20.3 c). */
  PeriodReopenExpired: 'PERIOD_REOPEN_EXPIRED',
  /** FIN-02 Bảng 3.1 dòng 23: to the decider, the same. */
  PeriodReopenExpiredDecider: 'PERIOD_REOPEN_EXPIRED_DECIDER',
  /** FIN-02 Bảng 3.1 dòng 19: to the named chief accountant, fix and lock again (QT-86 d). */
  PeriodRelockReminder: 'PERIOD_RELOCK_REMINDER',
  /** FIN-02 Bảng 3.1 dòng 27: to the CEO of the other company, a reopening confirmed (QT-84 g). */
  PeriodReopenConfirmedControl: 'CONTROL_PERIOD_REOPEN_CONFIRMED',
  /** FIN-02 Bảng 3.1 dòng 25: to every CEO, a voucher type's retention changed (QT-44, QT-84 a). */
  VoucherRetentionChangedControl: 'CONTROL_VOUCHER_RETENTION_CHANGED',
  /** FIN-04 "Tin do FIN-04 gửi" dòng 6: to the CEOs, a user's Lark link was changed or removed. */
  LarkLinkChangedControl: 'CONTROL_LARK_LINK_CHANGED',
  /** Dòng 7: to the Lark account that was just replaced or removed. */
  LarkLinkEnded: 'LARK_LINK_ENDED',
  /** Dòng 11: to the Lark account a user just linked. */
  LarkLinkConfirmed: 'LARK_LINK_CONFIRMED',
  /** Dòng 9: to an administrator, a notice failed for good (A7). */
  NoticeFailed: 'NOTICE_FAILED',
} as const;

export type TNotificationKind = (typeof ENotificationKind)[keyof typeof ENotificationKind];

export interface ITemporaryLockNotice {
  email: string;
  ip: string;
  maxAttempts: number;
  lockedAt: string;
  lockedUntil: string;
}

export interface IRepeatedWrongPasswordsNotice {
  /** Wrong passwords of the last hour, and the IP addresses they came from, as the notice is made. */
  failures: number;
  addresses: number;
}

/** A control notice: who acted, and when. */
export interface IControlNotice {
  actor: string;
  at: string;
}

/** A control notice about one account: who did it, to whom, when. */
export interface IAccountChangeNotice extends IControlNotice {
  accountName: string;
}

export interface IAccountCreatedNotice extends IAccountChangeNotice {
  email: string;
}

export interface IEmailChangedControlNotice extends IAccountChangeNotice {
  oldEmail: string;
  newEmail: string;
}

/** `accountName` is the name before the change. */
export interface INameChangedNotice extends IAccountChangeNotice {
  newName: string;
}

export interface IEmergencyLockNotice extends IAccountChangeNotice {
  /** Names of the companies the lock left without an active administrator. */
  companiesWithoutAdministrator: string[];
}

/** What the administration command did, under which signed document (FIN-01 Bảng 3.3a, QT-48b d). */
export interface IAdminCommandNotice {
  job: TAdminCommandJob;
  /** Who ran the command. */
  runBy: string;
  accountName: string;
  companyNames: string[];
  documentNo: string;
  /** `YYYY-MM-DD`. */
  documentDate: string;
  at: string;
}

/** Cells switched on for a role in the rows told at once (QT-40 d). */
export interface IRoleCellsNotice {
  actor: string;
  roleName: string;
  cells: { module: string; action: string }[];
  at: string;
}

/** A role renamed (QT-24): the original name, then the old and the new display names. */
export interface IRoleRenamedNotice {
  actor: string;
  originalName: string;
  oldName: string;
  newName: string;
  at: string;
}

export interface IPasswordChangedNotice {
  at: string;
}

export interface IEmailChangedNotice {
  oldEmail: string;
  newEmail: string;
  at: string;
  /** The old or the new address: each gets its own mail (FIN-01 QT-04 f). */
  sendTo: string;
}

export interface IAccountLockedNotice {
  at: string;
  isEmergency: boolean;
  /** Set when the lock came from a resignation (QT-43.2): the last working day, `YYYY-MM-DD`. */
  lastWorkingDay?: string;
}

/** Roles given or removed at a company (UC 4.9, QT-45.3 b): every role of one save, listed. */
export interface IRoleAssignedNotice extends IAccountChangeNotice {
  /** The display name, with the original one in brackets when they differ (QT-24 d). */
  roleName: string;
  companyName: string;
}

/** About a company as a whole: dual roles allowed, deactivated, reactivated. */
export interface ICompanyNotice extends IControlNotice {
  companyName: string;
}

/** A new evidence file of "Được kiêm nhiệm" (QT-36c c). */
export interface IDualRoleEvidenceNotice extends ICompanyNotice {
  fileName: string;
}

export const ECompanyOfficer = {
  ChiefAccountant: 'CHIEF_ACCOUNTANT',
  LegalRepresentative: 'LEGAL_REPRESENTATIVE',
} as const;

export type TCompanyOfficer = (typeof ECompanyOfficer)[keyof typeof ECompanyOfficer];

/**
 * One officer of a company replaced; `null` is nobody. A type, not an interface: the payload is
 * stored as JSON, which only takes types without unknown keys.
 */
export type TOfficerChange = {
  kind: TCompanyOfficer;
  from: string | null;
  to: string | null;
};

/** Every officer one save changed (QT-38 g, QT-46.1 d). */
export interface ICompanyOfficersNotice extends ICompanyNotice {
  changes: TOfficerChange[];
}

export interface IDepartmentHeadRemovedNotice extends ICompanyNotice {
  departmentName: string;
}

/** A head set, or changed to another person (QT-17 e). */
export interface IDepartmentHeadSetNotice extends IDepartmentHeadRemovedNotice {
  headName: string;
}

/** A head set who does not hold the Manager role at the company (UC 4.7, 3e). */
export interface IDepartmentHeadWithoutRoleNotice {
  actor: string;
  headName: string;
  departmentName: string;
  companyName: string;
}

/** The mark "Là Bộ phận Nhân sự" taken off a department (QT-17 h). */
export interface IDepartmentHrFlagRemovedNotice extends ICompanyNotice {
  departmentName: string;
}

/** The mark set: its head now confirms payroll account requests (QT-17 h, QT-44.5). */
export interface IDepartmentHrFlagSetNotice extends IDepartmentHrFlagRemovedNotice {
  /** `null`: the department has no head yet. */
  headName: string | null;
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

/**
 * FIN-02 QT-84, Bảng 3.1 row 9. The account is named by its code only, never its name: text a
 * user typed stays out of a notice (QT-84 d). The levels are worded when the mail is.
 */
export interface IAccountControlLevelChangedNotice extends IControlNotice {
  /**
   * The role that gave the actor "Đổi chính sách" at the working company, shown in brackets after
   * the name (FIN-01 mục 6 dòng 23, issue #6).
   */
  actorRole: string;
  accountCode: string;
  /** "tài khoản dùng chung": every company's CEO is told. */
  isShared: boolean;
  before: EManualControlLevel;
  after: EManualControlLevel;
  /**
   * The children raised with it (QT-81 c, issue #5): one notice for the whole change. By code
   * those the recipient sees, shared or own of a company where they hold FIN-02 View; the own
   * accounts of the other companies only counted (issue #14).
   */
  raisedCodes: string[];
  otherCompanyCount: number;
}

/** FIN-02 Bảng 3.1 row 26: the year and its company, as the row names them. */
export interface IFsIssuedOnFilledNotice extends IControlNotice {
  year: number;
  companyName: string;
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

/**
 * FIN-03 QT-32 c: an account is its bank and last 4 digits. `added` is the account added, or `null`
 * when only the default one changed; `defaultAccount` is the default one now, `null` when the
 * partner is left without any.
 */
export interface IPartnerBankAccountControlNotice {
  actorName: string;
  changedAt: string;
  partner: { code: string; name: string };
  added: { bank: string; lastDigits: string } | null;
  isDefaultChanged: boolean;
  defaultAccount: { bank: string; lastDigits: string } | null;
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

/** QT-44.8: a payroll account set, changed or removed; one notice per address of the owner. */
export interface IPayrollAccountChangedNotice {
  change: 'SET' | 'CHANGED' | 'REMOVED';
  employeeCode: string;
  companyName: string;
  /** Empty for a removal. The number is masked. */
  bankName: string | null;
  accountNo: string | null;
  holder: string | null;
  at: string;
  sendTo: string;
}

/** QT-23.1a b: a last working day recorded, changed or cancelled, told to the linked user. */
export interface IResignationRecordedNotice {
  isCancelled: boolean;
  employeeCode: string;
  companyName: string;
  /** `YYYY-MM-DD`. */
  lastDay: string;
  at: string;
}

/** QT-23.1a a: told to the director. */
export interface IResignationControlNotice extends IControlNotice {
  employeeCode: string;
  employeeName: string;
  companyName: string;
  lastDay: string;
}

/** QT-23.3 c, Bảng 3.3c: told to the accountants. The amount is never in it. */
export interface ILeaverAdvanceNotice {
  employeeCode: string;
  employeeName: string;
  /** `YYYY-MM-DD`. */
  lastDay: string;
}

/** QT-23.4a d, Bảng 3.3c: told to the administrators. */
export interface IResignationMistakenNotice {
  employeeName: string;
  /** The date taken back, `YYYY-MM-DD`. */
  lastDay: string;
}

/** QT-44.7b a: an approved account that pays another record. The number is masked. */
export interface IPayrollAccountDuplicateNotice extends IControlNotice {
  accountNo: string;
  employeeCode: string;
  employeeName: string;
  companyName: string;
  otherCode: string;
}

/** QT-43.2c: companies left without an active administrator or director by a resignation. */
export interface ICompanyLostLastHolderNotice {
  personName: string;
  lost: 'ADMINISTRATOR' | 'CEO';
  companyNames: string[];
}

/** QT-43.6a: a scheduled job failed. */
export interface IJobFailedNotice {
  jobName: string;
  at: string;
}

/** QT-46.2: the monthly exception report of one company, as text lines. */
export interface IMonthlyReportNotice {
  companyName: string;
  /** `YYYY-MM`. */
  month: string;
  lines: string[];
}

/** What a stored notice of each kind carries. A temporary password is never among it. */
/** `actor`, `author` and `poster` are names of roles: the actor of a reversal is who posted it. */
export interface IJournalReversedNotice extends IControlNotice {
  companyName: string;
  originalNumber: string;
  reversalNumber: string;
  /** The month of the period the reversal is in, `YYYY-MM`. */
  month: string;
  author: string;
  poster: string;
}

/** A run of UC 4.13 and the company it was for. No figure, no note: only counts and months. */
interface ILedgerRunNotice {
  companyName: string;
  startedAt: string;
}

export interface IReconciliationDiscrepancyNotice extends ILedgerRunNotice {
  discrepancyCount: number;
  /** The months of the periods with a line, `YYYY-MM`, oldest first. */
  months: string[];
}

/** `actor` is the name of the role that allows it, as the mail says who acted. */
export interface IDiscrepancyResolvedNotice extends ILedgerRunNotice, IControlNotice {
  /** The month of the line, `YYYY-MM`. One marking is about one balance: one line of the run named. */
  months: string[];
}

export interface IBalanceRecalculatedNotice extends IControlNotice {
  companyName: string;
  /** The lines that still differ once the balances were made again. */
  remainingCount: number;
}

/** What a check of the books found for the first time (QT-31 f). */
interface ILedgerTamperFacts {
  companyName: string;
  checkType: ELedgerCheckType;
  /** The months of the periods with a finding, `YYYY-MM`, oldest first. */
  months: string[];
  detectedAt: string;
}

export interface ILedgerTamperNotice extends ILedgerTamperFacts {
  /** The entries whose checksum differs, or the numbers missing: the first ones. */
  entryNumbers: string[];
  /** How many more there are. */
  moreCount: number;
  /** The role of who pressed "Kiểm tra sổ" (FIN-02 QT-22 g); left out when the night found it. */
  actor?: string;
}

/** For administrators, who see no figure of the books and no entry number (QT-59 c). */
export interface ILedgerTamperAdminNotice extends ILedgerTamperFacts {
  /** When the last check of this kind that found nothing ended; `null` when there was none. */
  lastMatchedAt: string | null;
}

/** The background work of the books, as a notice of its failure names it. */
export const ELedgerCheckWork = {
  Reconciliation: 'RECONCILIATION',
  IntegrityCheck: 'INTEGRITY_CHECK',
  Recalculation: 'RECALCULATION',
} as const;

export type TLedgerCheckWork = (typeof ELedgerCheckWork)[keyof typeof ELedgerCheckWork];

export interface IReconciliationRunFailedNotice extends ILedgerRunNotice {
  work: TLedgerCheckWork;
}

/** A request waiting for the CEO, as the notices name it: "Thêm nguồn tiền VCB-HL của Hoàn Long". */
export interface IApprovalRequestedNotice extends IControlNotice {
  request: string;
}

export interface IApprovalReminderNotice {
  request: string;
  /** When the request was sent. */
  since: string;
}

export interface IApprovalDecidedNotice {
  /** The decider with their role in brackets (FIN-01 mục 6 dòng 23). */
  decider: string;
  request: string;
  isApproved: boolean;
  at: string;
}

export interface ICashSourceChangedNotice extends IControlNotice {
  sourceCode: string;
  companyName: string;
  /** Only the maximum cash balance changed: the notice says so (Bảng 3.1 dòng 11). */
  isMaxBalanceOnly: boolean;
}

interface ICustodianNoticeBase {
  sourceCode: string;
  companyName: string;
}

export interface ICustodianAssignedNotice extends ICustodianNoticeBase {
  /** The day the new custodian takes over, yyyy-mm-dd. */
  fromDay: string;
  /** Holds View on FIN-02 there: told to open Finny, not to ask the chief accountant. */
  canViewCatalog: boolean;
}

export interface ICustodianReleasedNotice extends ICustodianNoticeBase {
  fromDay: string;
}

export interface ICustodianChangeExpiredNotice extends ICustodianNoticeBase {
  /** When the CEO confirmed the stop. */
  at: string;
}

export interface ICustodianMaxBalanceNotice extends ICustodianNoticeBase {
  canViewCatalog: boolean;
}

export interface ICustodianRoleRemovedNotice {
  person: string;
  roleName: string;
  /** The names of the cash sources the person held. */
  sources: string[];
}

export interface ICustodianIneligibleNotice {
  person: string;
  /** Code and name of each cash source the person held. */
  sources: string[];
  /** Nobody holds Update on FIN-02 at the company: the CEO is told instead. */
  isNobodyLeft: boolean;
}

/** What happened to the link (FIN-04 UC-03 A2, A5; FIN-01 "Luồng gỡ liên kết Lark"). */
export const ELarkLinkChange = {
  Changed: 'CHANGED',
  UnlinkedBySelf: 'UNLINKED_BY_SELF',
  UnlinkedByAdmin: 'UNLINKED_BY_ADMIN',
} as const;

export type TLarkLinkChange = (typeof ELarkLinkChange)[keyof typeof ELarkLinkChange];

export interface ILarkLinkChangedNotice extends IControlNotice {
  change: TLarkLinkChange;
  /** The user whose link it is; the actor too, unless an administrator removed it. */
  accountName: string;
  /** The names Lark gave the two accounts; the new one only for a change. */
  oldLarkName: string;
  newLarkName: string | null;
}

export interface ILarkLinkEndedNotice {
  accountName: string;
  at: string;
  /** The user is a CEO: they are told to warn an administrator, not a CEO. */
  isDirector: boolean;
}

export interface ILarkLinkConfirmedNotice {
  accountName: string;
}

/** How the notice to an administrator ends (FIN-04 "Câu của tin báo quản trị viên theo trường hợp"). */
export const ENoticeFailedAdvice = {
  /** The administrator can send it again. */
  Resend: 'RESEND',
  /** Nobody is administrator at the company: someone has to be made one first. */
  AppointAdministrator: 'APPOINT_ADMINISTRATOR',
  /** The notice was for the administrator: whoever is told in their place passes the word. */
  TellRecipient: 'TELL_RECIPIENT',
} as const;

export type TNoticeFailedAdvice = (typeof ENoticeFailedAdvice)[keyof typeof ENoticeFailedAdvice];

export interface INoticeFailedNotice {
  /** `null`: the failed notice is one whose title and text an administrator must not see. */
  title: string | null;
  /** The role the failed notice was sent to, by its display name; a name for a notice to a person. */
  recipientLabel: string;
  /** `null` for a notice of no company. */
  companyName: string | null;
  /** When the failed notice was written. */
  at: string;
  /** An `ENoticeReason`. */
  reason: string;
  advice: TNoticeFailedAdvice;
}

export interface INotificationPayloads {
  [ENotificationKind.TemporaryPassword]: { note: string };
  [ENotificationKind.LarkLinkChangedControl]: ILarkLinkChangedNotice;
  [ENotificationKind.LarkLinkEnded]: ILarkLinkEndedNotice;
  [ENotificationKind.LarkLinkConfirmed]: ILarkLinkConfirmedNotice;
  [ENotificationKind.NoticeFailed]: INoticeFailedNotice;
  [ENotificationKind.TemporaryLock]: ITemporaryLockNotice;
  [ENotificationKind.RepeatedWrongPasswords]: IRepeatedWrongPasswordsNotice;
  [ENotificationKind.TemporaryPasswordReissued]: IAccountChangeNotice;
  [ENotificationKind.PasswordChanged]: IPasswordChangedNotice;
  [ENotificationKind.AccountCreated]: IAccountCreatedNotice;
  [ENotificationKind.EmailChangedControl]: IEmailChangedControlNotice;
  [ENotificationKind.AccountLockedControl]: IAccountChangeNotice;
  [ENotificationKind.AccountUnlockedControl]: IAccountChangeNotice;
  [ENotificationKind.EmergencyLockControl]: IEmergencyLockNotice;
  [ENotificationKind.AdminCommandControl]: IAdminCommandNotice;
  [ENotificationKind.TemporaryLockRemovedControl]: IAccountChangeNotice;
  [ENotificationKind.NameChangedControl]: INameChangedNotice;
  [ENotificationKind.EmailChanged]: IEmailChangedNotice;
  [ENotificationKind.AccountLocked]: IAccountLockedNotice;
  [ENotificationKind.RoleAssignedControl]: IRoleAssignedNotice;
  [ENotificationKind.DualRolesAllowedControl]: ICompanyNotice;
  [ENotificationKind.DualRoleEvidenceUploadedControl]: IDualRoleEvidenceNotice;
  [ENotificationKind.CompanyOfficersChangedControl]: ICompanyOfficersNotice;
  [ENotificationKind.CompanyDeactivatedControl]: ICompanyNotice;
  [ENotificationKind.CompanyReactivatedControl]: ICompanyNotice;
  [ENotificationKind.DepartmentHeadSetControl]: IDepartmentHeadSetNotice;
  [ENotificationKind.DepartmentHeadRemovedControl]: IDepartmentHeadRemovedNotice;
  [ENotificationKind.DepartmentHeadWithoutRole]: IDepartmentHeadWithoutRoleNotice;
  [ENotificationKind.DepartmentHrFlagSetControl]: IDepartmentHrFlagSetNotice;
  [ENotificationKind.DepartmentHrFlagRemovedControl]: IDepartmentHrFlagRemovedNotice;
  [ENotificationKind.RoleRemovedControl]: IRoleAssignedNotice;
  [ENotificationKind.RoleCellsSwitchedOnControl]: IRoleCellsNotice;
  [ENotificationKind.RoleRenamedControl]: IRoleRenamedNotice;
  [ENotificationKind.SessionEndedControl]: IAccountChangeNotice;

  [ENotificationKind.PartnerCodeChangeTurn]: IPartnerCodeChangeNotice;
  [ENotificationKind.PartnerCodeChangeReminder]: IPartnerCodeChangeReminderNotice;
  [ENotificationKind.PartnerCodeChangeRejected]: IPartnerCodeChangeRejectedNotice;
  [ENotificationKind.PartnerMergedControl]: IPartnerMergedControlNotice;
  [ENotificationKind.PartnerCodeChangedControl]: IPartnerCodeChangedControlNotice;
  [ENotificationKind.PartnerBankAccountControl]: IPartnerBankAccountControlNotice;
  [ENotificationKind.AccountControlLevelChanged]: IAccountControlLevelChangedNotice;
  [ENotificationKind.FsIssuedOnFilledControl]: IFsIssuedOnFilledNotice;
  [ENotificationKind.PartnerMergeMisaReminder]: IPartnerMergeMisaReminderNotice;
  [ENotificationKind.PartnerCodeChangeMisaReminder]: IPartnerCodeChangeMisaReminderNotice;
  [ENotificationKind.PayrollAccountChanged]: IPayrollAccountChangedNotice;
  [ENotificationKind.ResignationRecorded]: IResignationRecordedNotice;
  [ENotificationKind.ResignationControl]: IResignationControlNotice;
  [ENotificationKind.LeaverAdvance]: ILeaverAdvanceNotice;
  [ENotificationKind.ResignationMistaken]: IResignationMistakenNotice;
  [ENotificationKind.PayrollAccountDuplicateControl]: IPayrollAccountDuplicateNotice;
  [ENotificationKind.CompanyLostLastHolderControl]: ICompanyLostLastHolderNotice;
  [ENotificationKind.JobFailed]: IJobFailedNotice;
  [ENotificationKind.MonthlyReport]: IMonthlyReportNotice;
  [ENotificationKind.JournalReversedControl]: IJournalReversedNotice;
  [ENotificationKind.ReconciliationDiscrepancyControl]: IReconciliationDiscrepancyNotice;
  [ENotificationKind.ReconciliationDiscrepancy]: IReconciliationDiscrepancyNotice;
  [ENotificationKind.DiscrepancyResolvedControl]: IDiscrepancyResolvedNotice;
  [ENotificationKind.BalanceRecalculatedControl]: IBalanceRecalculatedNotice;
  [ENotificationKind.LedgerTamperControl]: ILedgerTamperNotice;
  [ENotificationKind.LedgerTamperAdmin]: ILedgerTamperAdminNotice;
  [ENotificationKind.ReconciliationRunFailed]: IReconciliationRunFailedNotice;
  [ENotificationKind.ApprovalRequestedControl]: IApprovalRequestedNotice;
  [ENotificationKind.ApprovalReminderControl]: IApprovalReminderNotice;
  [ENotificationKind.ApprovalDecided]: IApprovalDecidedNotice;
  [ENotificationKind.CashSourceChangedControl]: ICashSourceChangedNotice;
  [ENotificationKind.CashSourceCustodianAssigned]: ICustodianAssignedNotice;
  [ENotificationKind.CashSourceCustodianReleased]: ICustodianReleasedNotice;
  [ENotificationKind.CashSourceCustodianChangeExpired]: ICustodianChangeExpiredNotice;
  [ENotificationKind.CashSourceMaxBalanceChanged]: ICustodianMaxBalanceNotice;
  [ENotificationKind.CustodianRoleRemoved]: ICustodianRoleRemovedNotice;
  [ENotificationKind.CustodianIneligible]: ICustodianIneligibleNotice;
  [ENotificationKind.PolicyChangedControl]: IPolicyChangedNotice;
  [ENotificationKind.ControlSettingChangedControl]: IControlSettingChangedNotice;
  [ENotificationKind.CeoOptionChangedControl]: IControlSettingChangedNotice;
  [ENotificationKind.AccountPostingUnlockedControl]: IAccountPostingUnlockedNotice;
  [ENotificationKind.PeriodLockedControl]: IPeriodLockedNotice;
  [ENotificationKind.PeriodReopenedControl]: IPeriodActionNotice;
  [ENotificationKind.PeriodLedgerMismatchControl]: IPeriodLedgerMismatchNotice;
  [ENotificationKind.PeriodLockOverdueControl]: IPeriodLockOverdueNotice;
  [ENotificationKind.FsIssueOverdueControl]: IFsIssueOverdueNotice;
  [ENotificationKind.PeriodReopenExpired]: IPeriodReopenExpiredNotice;
  [ENotificationKind.PeriodReopenExpiredDecider]: IPeriodReopenExpiredNotice;
  [ENotificationKind.PeriodRelockReminder]: IPeriodRelockReminderNotice;
  [ENotificationKind.PeriodReopenConfirmedControl]: IPeriodActionNotice;
  [ENotificationKind.VoucherRetentionChangedControl]: IVoucherRetentionChangedNotice;
}

/** FIN-02 Bảng 3.1 dòng 25: the type by its name, as the notice names it. */
export interface IVoucherRetentionChangedNotice extends IControlNotice {
  voucherTypeName: string;
}

/** Something done to a period: who, when. The period is `YYYY-MM`. */
export interface IPeriodActionNotice extends IControlNotice {
  period: string;
  companyName: string;
}

/** Bảng 3.1 dòng 4: `link` leads to the period list of its year with it selected. */
export interface IPeriodLedgerMismatchNotice extends IPeriodActionNotice {
  link: string | null;
}

/** QT-22 e: the entries numbered as they were added, amended or cancelled since the last lock. */
/** A type, not an interface: nested in a payload, it must be readable as JSON. */
export type TPeriodLedgerChange = {
  previousLockedAt: string;
  added: string[];
  amended: string[];
  cancelled: string[];
};

/**
 * Bảng 3.1 dòng 1; dòng 2 when `change` is set: the books of the period changed since the last lock.
 * Its lists are empty when they were changed outside Finny.
 */
export interface IPeriodLockedNotice extends IPeriodActionNotice {
  ledgerHash: string;
  change: TPeriodLedgerChange | null;
}

export interface IPeriodLockOverdueNotice {
  period: string;
  companyName: string;
  overdueDays: number;
  /** yyyy-mm-dd. */
  deadline: string;
  unmet: EPeriodLockConditionCode[];
}

export interface IFsIssueOverdueNotice {
  year: number;
  companyName: string;
  /** yyyy-mm-dd. */
  yearEndDate: string;
  days: number;
}

export interface IPeriodReopenExpiredNotice {
  at: string;
  period: string;
  /** The period whose lock made the request expire. */
  nextPeriod: string;
  companyName: string;
}

export interface IPeriodRelockReminderNotice {
  actor: string;
  period: string;
  companyName: string;
  /** yyyy-mm-dd (QT-86 d). */
  deadline: string;
}

/** FIN-02 Bảng 3.1 dòng 10, without the number of the regulation (QT-84 d, issue #30). */
export interface IAccountPostingUnlockedNotice extends IControlNotice {
  accountCode: string;
  isShared: boolean;
  regulationCompanyName: string;
}

/** FIN-02 Bảng 3.1 dòng 24: the choice is named by its key, the reason is never quoted. */
export interface IPolicyChangedNotice extends IControlNotice {
  policyKey: EAccountingPolicyKey;
  year: number;
  companyName: string;
}

/** FIN-02 Bảng 3.1 dòng 8, 14: the setting by its key, its values before and after. */
export interface IControlSettingChangedNotice extends IControlNotice {
  settingKey: EControlSettingKey;
  companyName: string;
  before: number;
  after: number;
}
