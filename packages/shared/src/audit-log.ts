/**
 * What an audit log line records (FIN-21, table 4.1b). The list grows with later releases: the
 * database stores the value as text, and the backend refuses a value that is not listed here.
 */
export const EAuditAction = {
  Create: 'CREATE',
  Update: 'UPDATE',
  Delete: 'DELETE',
  Post: 'POST',
  Unpost: 'UNPOST',
  /** FIN-13 QT-19: a posted entry changed in place, under a reason. */
  AmendPosted: 'AMEND_POSTED',
  /** FIN-13 QT-23: on the original, when a reversal of it is posted. */
  Reverse: 'REVERSE',
  Cancel: 'CANCEL',
  Approve: 'APPROVE',
  LockPeriod: 'LOCK_PERIOD',
  Reopen: 'REOPEN',
  /** FIN-02 QT-22 g: "Kiểm tra sổ" found the books of a locked period changed. */
  LedgerMismatch: 'LEDGER_MISMATCH',
  ChangePolicy: 'CHANGE_POLICY',
  ConfirmDifference: 'CONFIRM_DIFFERENCE',
  Login: 'LOGIN',
  /** FIN-21, row 24: the user pressed "Đăng xuất". A session that ends any other way has no such line. */
  Logout: 'LOGOUT',
  Export: 'EXPORT',
  Print: 'PRINT',
  RetentionPurge: 'RETENTION_PURGE',
  Reveal: 'REVEAL',
  Rejected: 'REJECTED',
  BackupRestore: 'BACKUP_RESTORE',
  EmergencyLock: 'EMERGENCY_LOCK',
  TempLock: 'TEMP_LOCK',
  /** A scheduled job failed or stuck (FIN-01 QT-43.6a): it goes in the monthly report of the root. */
  JobFailed: 'JOB_FAILED',
} as const;

export type EAuditAction = (typeof EAuditAction)[keyof typeof EAuditAction];

/** Where a line comes from (FIN-21, table 4.1 row 13). */
export const EAuditSource = {
  User: 'USER',
  Setup: 'SETUP',
  Schedule: 'SCHEDULE',
  AdminCommand: 'ADMIN_COMMAND',
  BackupRestore: 'BACKUP_RESTORE',
} as const;

export type EAuditSource = (typeof EAuditSource)[keyof typeof EAuditSource];

/** The kinds of data a line can be about. Each module adds its own when it starts logging. */
export const EAuditObjectType = {
  User: 'USER',
  Session: 'SESSION',
  Company: 'COMPANY',
  CompanyDualRoleEvidence: 'COMPANY_DUAL_ROLE_EVIDENCE',
  Role: 'ROLE',
  RolePermission: 'ROLE_PERMISSION',
  UserCompanyRole: 'USER_COMPANY_ROLE',
  Department: 'DEPARTMENT',
  Employee: 'EMPLOYEE',
  PayrollAccountRequest: 'PAYROLL_ACCOUNT_REQUEST',
  /** FIN-03: a partner of the directory. */
  Partner: 'PARTNER',
  /** FIN-03: another name a partner is found by (QT-22 b). */
  PartnerAlias: 'PARTNER_ALIAS',
  /** FIN-03: a request to change a partner's code (UC 4.10). */
  PartnerCodeChange: 'PARTNER_CODE_CHANGE',
  /** FIN-03: a group of partners (UC 4.3). */
  PartnerGroup: 'PARTNER_GROUP',
  /** FIN-03: a bank account of a partner (QT-07). */
  PartnerBankAccount: 'PARTNER_BANK_ACCOUNT',
  /** FIN-03: an upload of partners from Excel (UC 4.6). */
  PartnerImport: 'PARTNER_IMPORT',
  /** FIN-03: a suggestion that two partners are one (UC 4.9). */
  PartnerMergeSuggestion: 'PARTNER_MERGE_SUGGESTION',
  /** FIN-03: what one company sets for a partner (UC 4.7). */
  PartnerCompanySetting: 'PARTNER_COMPANY_SETTING',
  /** FIN-02: an account of the chart (UC 4.2). */
  Account: 'ACCOUNT',
  /** FIN-13: a journal entry with its lines. */
  JournalEntry: 'JOURNAL_ENTRY',
  /** FIN-13: a file attached to an entry. */
  JournalEntryAttachment: 'JOURNAL_ENTRY_ATTACHMENT',
  /** FIN-13: the cash flow indicator of a cash line (QT-79). */
  CashFlowLine: 'CASH_FLOW_LINE',
  /** FIN-13: a balance that differs from the ledger (QT-57). */
  BalanceDiscrepancy: 'BALANCE_DISCREPANCY',
  /** FIN-13: a run that compared, or made again, the balances (QT-55, QT-76). */
  BalanceReconciliationRun: 'BALANCE_RECONCILIATION_RUN',
  /** FIN-13: the document numbers of a type over one cycle (QT-10). */
  DocumentNumberSequence: 'DOCUMENT_NUMBER_SEQUENCE',
  /** FIN-13: a payroll file of a month before Finny (QT-82). */
  PayrollImport: 'PAYROLL_IMPORT',
  /** FIN-13: an export of the general journal to MISA. */
  MisaExport: 'MISA_EXPORT',
  /** FIN-02: a fiscal year with its periods (UC 4.3). */
  FiscalYear: 'FISCAL_YEAR',
  /** FIN-02: a period locked, reopened or checked (UC 4.4). */
  AccountingPeriod: 'ACCOUNTING_PERIOD',
  /** FIN-02: a row of the lookup of old MISA accounts (UC 4.6). */
  MisaAccount: 'MISA_ACCOUNT',
  /** FIN-02: a currency (UC 4.13). */
  Currency: 'CURRENCY',
  /** FIN-02: a cash box, bank account or e-wallet of a company (UC 4.16). */
  CashSource: 'CASH_SOURCE',
  /** FIN-02: an expense group or item with its documents (UC 4.8, 4.9). */
  ExpenseItem: 'EXPENSE_ITEM',
  /** FIN-02: a project of a company (UC 4.15). */
  Project: 'PROJECT',
  /** FIN-02: a sub item of a project (UC 4.15). */
  ProjectSubItem: 'PROJECT_SUB_ITEM',
  /** FIN-21: a change waiting for the CEO (UC 4.9). */
  ApprovalRequest: 'APPROVAL_REQUEST',
  /** FIN-02: an accounting regulation of a company (UC 4.7). */
  AccountingRegulation: 'ACCOUNTING_REGULATION',
  /** FIN-02: the policy choices of a fiscal year (UC 4.7). */
  AccountingPolicy: 'ACCOUNTING_POLICY',
  /** FIN-02: a control parameter or a CEO option of a company (UC 4.7). */
  ControlSetting: 'CONTROL_SETTING',
  /** FIN-02: a voucher type (UC 4.10). */
  VoucherType: 'VOUCHER_TYPE',
  /** FIN-02: whether a voucher type needs its original file, shared or a company's (UC 4.10). */
  VoucherAttachmentRule: 'VOUCHER_ATTACHMENT_RULE',
  /** FIN-02: how a company numbers a voucher type or its entries (UC 4.17). */
  NumberingRule: 'NUMBERING_RULE',
  /** FIN-02: a sample transaction with its lines (UC 4.11). */
  SampleEntry: 'SAMPLE_ENTRY',
  /** FIN-02: a default account row, shared or a company's own (UC 4.12). */
  DefaultAccount: 'DEFAULT_ACCOUNT',
  /** FIN-02: a line of a statement, which only the seed update changes (UC 4.5, QT-24). */
  ReportLine: 'REPORT_LINE',
  /** FIN-02: an account under a line of a statement (UC 4.5). */
  ReportLineAccount: 'REPORT_LINE_ACCOUNT',
  /** FIN-02: a row of the mapping of cash lines to B03 (UC 4.19). */
  CashFlowMapping: 'CASH_FLOW_MAPPING',
  /** A refused attempt that is about a screen, not a record. */
  Screen: 'SCREEN',
  /** A run of a scheduled job (00:00, 02:00, the monthly report). */
  ScheduledJob: 'SCHEDULED_JOB',
  StoredFile: 'STORED_FILE',
  /** FIN-21: lines of the audit log itself, when the retention job removes them. */
  AuditLog: 'AUDIT_LOG',
  LoginAttempt: 'LOGIN_ATTEMPT',
  /** FIN-21: a file attached to a record. Its `objectId` is `composeFileLinkKey`. */
  FileLink: 'FILE_LINK',
} as const;

export type EAuditObjectType = (typeof EAuditObjectType)[keyof typeof EAuditObjectType];

/**
 * The screen or report an export or a print line is about (FIN-21, table 4.1 row 6): such a line
 * has the object type `SCREEN` and one of these under `screen` in its after value.
 */
export const EAuditScreen = {
  AccessReview: 'ACCESS_REVIEW',
  Accounts: 'ACCOUNTS',
  MisaAccounts: 'MISA_ACCOUNTS',
  Partners: 'PARTNERS',
  AccountLedger: 'ACCOUNT_LEDGER',
  TrialBalance: 'TRIAL_BALANCE',
  PartyBalances: 'PARTY_BALANCES',
} as const;

export type EAuditScreen = (typeof EAuditScreen)[keyof typeof EAuditScreen];

/** Why an attempt was refused and logged as such (FIN-01 QT-34 h). */
export const EAuditRejectionReason = {
  MissingPermission: 'MISSING_PERMISSION',
  HardLock: 'HARD_LOCK',
  LastHolder: 'LAST_HOLDER',
  ForbiddenRolePair: 'FORBIDDEN_ROLE_PAIR',
  DualRolesNotAllowed: 'DUAL_ROLES_NOT_ALLOWED',
  /** FIN-03 §1: an administrator at any company does not create, edit or delete partners. */
  AdministratorRole: 'ADMINISTRATOR_ROLE',
} as const;

export type EAuditRejectionReason =
  (typeof EAuditRejectionReason)[keyof typeof EAuditRejectionReason];

/** The module a line belongs to: the right to read its before and after values follows it. */
export const EAuditModule = {
  Fin01: 'FIN-01',
  Fin01Hr: 'FIN-01-HR',
  Fin02: 'FIN-02',
  Fin03: 'FIN-03',
  Fin04: 'FIN-04',
  Fin13: 'FIN-13',
  Fin21: 'FIN-21',
} as const;

export type EAuditModule = (typeof EAuditModule)[keyof typeof EAuditModule];

/**
 * Fields that hold personal data (FIN-01 QT-21a). They are encrypted wherever they are stored and
 * shown as their last four characters.
 */
export const PERSONAL_DATA_FIELDS: readonly string[] = [
  'citizenId',
  'personalTaxCode',
  'socialInsuranceNo',
  'bankAccountNo',
  'oldAccountNo',
  'newAccountNo',
  // FIN-03 QT-34: a partner's ID numbers and its bank account numbers.
  'identityNo',
  'otherIdentityNos',
  'accountNo',
  // FIN-02: the account number of a bank cash source (FIN-21, "Số bị che").
  'accountNumber',
];

/**
 * The `objectId` of the audit lines about a file linked to a record: the lines of one record share
 * a prefix, which is how its history finds them (FIN-21 UC-03 step 1).
 */
export const composeFileLinkKey = (
  objectType: EAuditObjectType,
  recordId: string,
  fileId: string,
): string => `${objectType}:${recordId}:${fileId}`;

/** What every file link key of one record starts with. */
export const composeFileLinkPrefix = (objectType: EAuditObjectType, recordId: string): string =>
  `${objectType}:${recordId}:`;

/**
 * The module of a line that was written without one, by the kind of record it is about: its values
 * are shown to whoever holds the View cell of that module (FIN-21 "Xem giá trị trước, giá trị sau").
 */
export const AUDIT_OBJECT_MODULES: Partial<Record<EAuditObjectType, EAuditModule>> = {
  [EAuditObjectType.User]: EAuditModule.Fin01,
  [EAuditObjectType.UserCompanyRole]: EAuditModule.Fin01,
  [EAuditObjectType.Role]: EAuditModule.Fin01,
  [EAuditObjectType.RolePermission]: EAuditModule.Fin01,
  [EAuditObjectType.Company]: EAuditModule.Fin01,
  [EAuditObjectType.CompanyDualRoleEvidence]: EAuditModule.Fin01,
  [EAuditObjectType.Department]: EAuditModule.Fin01Hr,
  [EAuditObjectType.Employee]: EAuditModule.Fin01Hr,
  [EAuditObjectType.PayrollAccountRequest]: EAuditModule.Fin01Hr,
  [EAuditObjectType.Account]: EAuditModule.Fin02,
  [EAuditObjectType.Partner]: EAuditModule.Fin03,
  [EAuditObjectType.JournalEntry]: EAuditModule.Fin13,
};
