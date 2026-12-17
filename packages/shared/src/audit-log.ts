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
  Cancel: 'CANCEL',
  Approve: 'APPROVE',
  LockPeriod: 'LOCK_PERIOD',
  Reopen: 'REOPEN',
  ChangePolicy: 'CHANGE_POLICY',
  ConfirmDifference: 'CONFIRM_DIFFERENCE',
  Login: 'LOGIN',
  Export: 'EXPORT',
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
  /** A refused attempt that is about a screen, not a record. */
  Screen: 'SCREEN',
  /** A run of a scheduled job (00:00, 02:00, the monthly report). */
  ScheduledJob: 'SCHEDULED_JOB',
  StoredFile: 'STORED_FILE',
  LoginAttempt: 'LOGIN_ATTEMPT',
} as const;

export type EAuditObjectType = (typeof EAuditObjectType)[keyof typeof EAuditObjectType];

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
];
