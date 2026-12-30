/**
 * Machine-readable reason of a failed response. Clients branch on this, never on `message`
 * (English text meant for logs and developers).
 *
 * The first group is what the HTTP status alone says. The rest name one business rule each.
 */
export const EApiErrorCode = {
  BadRequest: 'BAD_REQUEST',
  ValidationFailed: 'VALIDATION_FAILED',
  Unauthenticated: 'UNAUTHENTICATED',
  Forbidden: 'FORBIDDEN',
  /**
   * `mentions` holds the code of the record when the page opened by an old link names one deleted
   * since (MSG-CHUNG-11): a partner of FIN-03 so far.
   */
  NotFound: 'NOT_FOUND',
  Conflict: 'CONFLICT',
  RateLimited: 'RATE_LIMITED',
  UpstreamUnavailable: 'UPSTREAM_UNAVAILABLE',
  Internal: 'INTERNAL_ERROR',

  InvalidCredentials: 'INVALID_CREDENTIALS',
  LoginLocked: 'LOGIN_LOCKED',
  /** The wrong password that started the lock; later tries get `LoginLocked`. */
  LoginLockStarted: 'LOGIN_LOCK_STARTED',
  // The five below are only answered when the password was right, so they reveal nothing.
  AccountLocked: 'ACCOUNT_LOCKED',
  AccountLockedAdministrator: 'ACCOUNT_LOCKED_ADMINISTRATOR',
  AccountLockedResigned: 'ACCOUNT_LOCKED_RESIGNED',
  TemporaryPasswordExpired: 'TEMPORARY_PASSWORD_EXPIRED',
  TemporaryPasswordExpiredAdministrator: 'TEMPORARY_PASSWORD_EXPIRED_ADMINISTRATOR',
  PasswordChangeRequired: 'PASSWORD_CHANGE_REQUIRED',
  /** The caller resigned everywhere (FIN-01 QT-43.4 e): only their own profile and logging out. */
  ResignedProfileOnly: 'RESIGNED_PROFILE_ONLY',
  PermissionDenied: 'PERMISSION_DENIED',
  NoRoleAtCompany: 'NO_ROLE_AT_COMPANY',
  WorkingCompanyChanged: 'WORKING_COMPANY_CHANGED',
  CompanyInactive: 'COMPANY_INACTIVE',
  PasswordConfirmationRequired: 'PASSWORD_CONFIRMATION_REQUIRED',
  PasswordConfirmationWrong: 'PASSWORD_CONFIRMATION_WRONG',
  CurrentPasswordWrong: 'CURRENT_PASSWORD_WRONG',
  NewPasswordSameAsCurrent: 'NEW_PASSWORD_SAME_AS_CURRENT',
  DefaultCompanyNotAllowed: 'DEFAULT_COMPANY_NOT_ALLOWED',
  SessionNotFound: 'SESSION_NOT_FOUND',
  /** The session in use ends by logging out, not from the list of sessions. */
  CannotEndCurrentSession: 'CANNOT_END_CURRENT_SESSION',
  /**
   * 409, from the server of the web application alone: the tab was opened for another user than the
   * one the cookies of the request belong to. Someone else has logged in on this browser since.
   */
  SessionUserChanged: 'SESSION_USER_CHANGED',
  InvalidRefreshToken: 'INVALID_REFRESH_TOKEN',
  /**
   * 401: a role was given to or taken from the user, which ended the session (FIN-01 UC 4.1, 6a).
   * The one reason a caller is told, and only one who holds a token of that session.
   */
  SessionEndedByRoleChange: 'SESSION_ENDED_BY_ROLE_CHANGE',
  EmailTaken: 'EMAIL_TAKEN',
  /** Someone else saved the account after the form was opened. */
  UserChanged: 'USER_CHANGED',
  /** The email of a CEO, chief accountant or accountant only changes by a signed document. */
  EmailChangeForbidden: 'EMAIL_CHANGE_FORBIDDEN',
  CannotActOnSelf: 'CANNOT_ACT_ON_SELF',
  UserLocked: 'USER_LOCKED',
  /**
   * The person chosen has a last working day on their record at this company (FIN-01 QT-43.7 b).
   * `mentions`: their name, that day as `YYYY-MM-DD`, the company.
   */
  PersonHasResignation: 'PERSON_HAS_RESIGNATION',
  UserNotLocked: 'USER_NOT_LOCKED',
  UserNotTempLocked: 'USER_NOT_TEMP_LOCKED',
  /** Locked by a CEO in an emergency: only the administration command unlocks it (FIN-01 QT-10a e). */
  UserEmergencyLocked: 'USER_EMERGENCY_LOCKED',
  /** Locking would leave a company without its last active administrator or CEO. */
  LastHolder: 'LAST_HOLDER',
  /** The owner has resigned everywhere: HR records a return to work first. */
  UserResigned: 'USER_RESIGNED',
  EmergencyLockNotAllowed: 'EMERGENCY_LOCK_NOT_ALLOWED',
  /** FIN-21 UC 4.1 step 6a: the audit line could not be written, so the change was not saved. */
  AuditLogWriteFailed: 'AUDIT_LOG_WRITE_FAILED',

  /** One or more fields of a form break a business rule: `fieldErrors` names each, with its code. */
  FieldsRejected: 'FIELDS_REJECTED',
  // From here down to `DepartmentHrFlagTaken`, the codes are answered inside `fieldErrors`, as
  // `UserLocked` (S1d, 3d), `PersonHasResignation` (QT-43.7 b) and `CannotActOnSelf` (QT-17 g) also
  // are on a company or department form.
  FieldRequired: 'FIELD_REQUIRED',
  /** MSG-CHUNG-21: a text sent around its box, longer than the box takes. `mentions`: the most. */
  FieldTooLong: 'FIELD_TOO_LONG',
  /** Another company has this code, whatever the case (QT-12 a). `mentions`: its code. */
  CompanyCodeTaken: 'COMPANY_CODE_TAKEN',
  /** A character other than letters without marks, digits and - _ . (UC 4.6, 4b). */
  CompanyCodeInvalid: 'COMPANY_CODE_INVALID',
  CompanyAddressTooLong: 'COMPANY_ADDRESS_TOO_LONG',
  /** `mentions`: the code of the company that holds it. */
  CompanyTaxCodeTaken: 'COMPANY_TAX_CODE_TAKEN',
  CompanyTaxCodeInvalid: 'COMPANY_TAX_CODE_INVALID',
  /** No parent, or one that does not exist or is inactive (UC 4.6, 4c). */
  CompanyParentRequired: 'COMPANY_PARENT_REQUIRED',
  /** The parent is the company itself or one below it. */
  CompanyParentCycle: 'COMPANY_PARENT_CYCLE',
  /** A parent was sent for the root company (QT-15 a). */
  CompanyRootHasNoParent: 'COMPANY_ROOT_HAS_NO_PARENT',
  /** Out of range, more than two decimals, not a number, or sent without a parent. */
  OwnershipRatioInvalid: 'OWNERSHIP_RATIO_INVALID',
  /** Well written, but 50 or less: too little to be the parent (UC 4.6, 4c). */
  OwnershipRatioTooLow: 'OWNERSHIP_RATIO_TOO_LOW',
  /** `mentions`: the person, who does not hold the chief accountant role at this company. */
  ChiefAccountantRoleMissing: 'CHIEF_ACCOUNTANT_ROLE_MISSING',
  /** Dual roles cannot be turned off: `mentions` lists everyone holding such a pair here (S1c). */
  DualRoleHoldersRemain: 'DUAL_ROLE_HOLDERS_REMAIN',
  /** No valid evidence file: none yet, or not a PDF or an image, or too large (S1f). */
  DualRoleEvidenceInvalid: 'DUAL_ROLE_EVIDENCE_INVALID',
  /** QT-80 d: an active cash source is kept by someone who is no cashier. `mentions`: its name. */
  DualRoleCustodianNotCashier: 'DUAL_ROLE_CUSTODIAN_NOT_CASHIER',
  /** A new code has a character outside `DEPARTMENT_CODE_PATTERN`. */
  DepartmentCodeInvalid: 'DEPARTMENT_CODE_INVALID',
  /** `mentions`: the name of the company, the code already taken. */
  DepartmentCodeTaken: 'DEPARTMENT_CODE_TAKEN',
  /** Another company's, inactive, missing, the department itself or one below it (3c). */
  DepartmentParentInvalid: 'DEPARTMENT_PARENT_INVALID',
  /** The record is not a working one of this company (3d). */
  DepartmentHeadNotEmployed: 'DEPARTMENT_HEAD_NOT_EMPLOYED',
  /** The record is not linked to an account (3d). */
  DepartmentHeadNotLinked: 'DEPARTMENT_HEAD_NOT_LINKED',
  /**
   * 3f (QT-17 h): another department of the company already carries the mark "Là Bộ phận Nhân
   * sự". `mentions`: the name of the company, the code of that department.
   */
  DepartmentHrFlagTaken: 'DEPARTMENT_HR_FLAG_TAKEN',
  /** UC 4.7 step 4, in `fieldErrors`: of an inactive department only that mark changes. */
  DepartmentInactiveFieldLocked: 'DEPARTMENT_INACTIVE_FIELD_LOCKED',

  /** Someone else changed the company after the page was loaded, its status included. */
  CompanyChanged: 'COMPANY_CHANGED',
  /** The caller works in the company they try to deactivate (N1a). */
  CompanyIsWorkingCompany: 'COMPANY_IS_WORKING_COMPANY',
  /** The root company is never deactivated (N1b). */
  CompanyIsRoot: 'COMPANY_IS_ROOT',
  /** `mentions`: the active companies it is still the parent of (N1c). */
  CompanyHasActiveSubsidiaries: 'COMPANY_HAS_ACTIVE_SUBSIDIARIES',
  /** `mentions`: the code of the inactive parent (N3a). */
  CompanyParentInactive: 'COMPANY_PARENT_INACTIVE',
  /** No active user holds the administrator role there (N3b). */
  CompanyHasNoActiveAdministrator: 'COMPANY_HAS_NO_ACTIVE_ADMINISTRATOR',
  /** Someone else changed the department after the page was loaded, its status included. */
  DepartmentChanged: 'DEPARTMENT_CHANGED',
  /** Deleted since the page read it. `mentions`: its code, who deleted it, their role, when. */
  DepartmentRemoved: 'DEPARTMENT_REMOVED',
  /** It still has an active child department (5a). */
  DepartmentHasActiveChildren: 'DEPARTMENT_HAS_ACTIVE_CHILDREN',
  /**
   * Someone works there, or it has a head (5c). `mentions`: its name. `details`: a
   * `TDepartmentStaffIssue` each, the employees first.
   */
  DepartmentHasStaff: 'DEPARTMENT_HAS_STAFF',
  /** `mentions`: the code of the inactive parent (5b). */
  DepartmentParentInactive: 'DEPARTMENT_PARENT_INACTIVE',
  /** An employee record, working or not, or a child department names it (6a). */
  DepartmentInUse: 'DEPARTMENT_IN_USE',

  // FIN-01 roles and the permission matrix (UC 4.9 to 4.11). `mentions` carry the names the
  // sentence of the branch needs.
  /** The person already holds the role there (3a). `mentions`: the role. */
  RoleAlreadyAssigned: 'ROLE_ALREADY_ASSIGNED',
  /** A pair barred at one company (3b, 3c, QT-27). `mentions`: the two roles. */
  RolePairForbidden: 'ROLE_PAIR_FORBIDDEN',
  /** An administrator may only also hold Manager and Requester (3b, QT-45.1 b). */
  AdministratorExtraRoleForbidden: 'ADMINISTRATOR_EXTRA_ROLE_FORBIDDEN',
  /** Manager or Requester with Administrator at a company without dual roles (3g). */
  AdministratorExtraRoleNeedsDualRoles: 'ADMINISTRATOR_EXTRA_ROLE_NEEDS_DUAL_ROLES',
  /**
   * A pair allowed by the dual-role mark: send again with the confirmation. `mentions`: the
   * accounting roles of the pair with Cashier (3d), or Administrator, then what goes with it (3g).
   */
  DualRoleConfirmationRequired: 'DUAL_ROLE_CONFIRMATION_REQUIRED',
  /** Nobody assigns a role to themselves (3e, QT-45.3). */
  RoleSelfAssignment: 'ROLE_SELF_ASSIGNMENT',
  /** The director role is only given by the recovery command (3h). */
  CeoRoleNotAssignable: 'CEO_ROLE_NOT_ASSIGNABLE',
  /** The employee record there has a resignation date (3i). `mentions`: the date, the company. */
  RoleHolderResigned: 'ROLE_HOLDER_RESIGNED',
  /**
   * The account is linked to no working employee record, which the role needs (3j, QT-45.1 e).
   * `mentions`: the roles of the save that need one.
   */
  RoleNeedsEmployeeRecord: 'ROLE_NEEDS_EMPLOYEE_RECORD',
  /** The person stands as chief accountant of the company (G2a). */
  RoleHolderIsChiefAccountant: 'ROLE_HOLDER_IS_CHIEF_ACCOUNTANT',
  /** The manager heads departments there: send again with the confirmation (G2d). `mentions`: them. */
  DepartmentHeadConfirmationRequired: 'DEPARTMENT_HEAD_CONFIRMATION_REQUIRED',
  /** The role is not held there any more: someone removed it first. */
  RoleNotAssigned: 'ROLE_NOT_ASSIGNED',
  /** Someone saved the role's matrix or name after the page was loaded. */
  RoleChanged: 'ROLE_CHANGED',
  /** View cannot go off while another action of the row is on (4a, QT-30 b). */
  ViewCellRequired: 'VIEW_CELL_REQUIRED',
  /** The cell is a hard lock (Bảng 3.1a). */
  CellHardLocked: 'CELL_HARD_LOCKED',
  /** An accounting cell switched on for a role the caller holds (4f, QT-40 e). */
  OwnRoleCellForbidden: 'OWN_ROLE_CELL_FORBIDDEN',
  /** The cell does not exist on that row (Bảng 4.11d). */
  CellNotInCatalogue: 'CELL_NOT_IN_CATALOGUE',
  /** Another role already has the name, ignoring case (S1b). `mentions`: that role. */
  RoleNameTaken: 'ROLE_NAME_TAKEN',
  /** The name is the name of a menu item (S1b). `mentions`: the menu item. */
  RoleNameIsMenuName: 'ROLE_NAME_IS_MENU_NAME',
  /**
   * Someone saved the name or the description of the role since the form read them (MSG-CHUNG-02).
   * `mentions`: the role, then who, the name of the role they did it with, when.
   */
  RoleDetailsChanged: 'ROLE_DETAILS_CHANGED',
  /** The caller did, in another browser tab (MSG-CHUNG-03). `mentions`: the role, when. */
  RoleDetailsChangedByYou: 'ROLE_DETAILS_CHANGED_BY_YOU',

  /**
   * Someone else saved the record, of a catalogue of FIN-02 or of a partner, after the page read it
   * (FIN-01 mục 6 dòng 7, FIN-03 mục 6, MSG-CHUNG-02): the request named the `updatedAt` it read in
   * `expectedUpdatedAt`, and nothing was saved. `mentions`: the kind of record
   * (`EAuditObjectType`), what tells it from the others of its kind in two parts (the second may be
   * ''), then who, the role they did it by ('' when it is not known), when.
   */
  RecordChanged: 'RECORD_CHANGED',
  /** The caller did, in another browser tab (MSG-CHUNG-03). `mentions`: the record, when. */
  RecordChangedByYou: 'RECORD_CHANGED_BY_YOU',
  /**
   * It was deleted since it was read (MSG-CHUNG-10). `mentions`: as `RecordChanged`, where an old
   * code of a partner is a `PARTNER_OLD_CODE`: the log keeps its removal as a change of the partner.
   */
  RecordRemoved: 'RECORD_REMOVED',
  /** What a button asks was just done by someone else, as a partner already stopped (MSG-CHUNG-04). */
  DoneBySomeoneElse: 'DONE_BY_SOMEONE_ELSE',

  // FIN-01 employee records and payroll account requests (UC 4.8). The codes down to
  // `EmployeeIsLinked` are answered inside `fieldErrors`.
  /** 5b. `mentions`: the code, the company. */
  EmployeeCodeTaken: 'EMPLOYEE_CODE_TAKEN',
  /** 5b (MSG-CHUNG-19): a code edited, or of a prior leaver, has a character outside the rule. */
  EmployeeCodeInvalid: 'EMPLOYEE_CODE_INVALID',
  /** The account is linked to another record of this company (5c). `mentions`: its code. */
  EmployeeUserTaken: 'EMPLOYEE_USER_TAKEN',
  /** A citizen id, tax code or social insurance number of another record (5d). `mentions`: code. */
  EmployeeNumberTaken: 'EMPLOYEE_NUMBER_TAKEN',
  CitizenIdInvalid: 'CITIZEN_ID_INVALID',
  SocialInsuranceNoInvalid: 'SOCIAL_INSURANCE_NO_INVALID',
  PersonalTaxCodeInvalid: 'PERSONAL_TAX_CODE_INVALID',
  /** 5e, Đ2b: letters without marks and digits, 34 at most once spaces and dashes are dropped. */
  BankAccountNoInvalid: 'BANK_ACCOUNT_NO_INVALID',
  /** 5k: the year is before 2000 or after next year. */
  EmployeeDateYearInvalid: 'EMPLOYEE_DATE_YEAR_INVALID',
  /** 5l: a prior leaver whose last working day is not before `FINNY_ADOPTION_DATE`. */
  PriorLeaverDateTooLate: 'PRIOR_LEAVER_DATE_TOO_LATE',
  /** 5f: the manager is the record itself. */
  EmployeeManagerSelf: 'EMPLOYEE_MANAGER_SELF',
  /** 5f: the manager does not work at this company. `mentions`: the manager's code. */
  EmployeeManagerNotWorking: 'EMPLOYEE_MANAGER_NOT_WORKING',
  /** 5f: the department is inactive or of another company. `mentions`: its name. */
  EmployeeDepartmentUnavailable: 'EMPLOYEE_DEPARTMENT_UNAVAILABLE',
  /** 5i: the linked account cannot change, the record has a resignation date. `mentions`: it. */
  EmployeeLinkHasResignation: 'EMPLOYEE_LINK_HAS_RESIGNATION',
  /** 5i: the record resigned and has never been linked: an account cannot be linked now. */
  EmployeeLinkResignedUnlinked: 'EMPLOYEE_LINK_RESIGNED_UNLINKED',
  /** 5i: the person resigned and the account is still open. */
  EmployeeLinkAccountOpen: 'EMPLOYEE_LINK_ACCOUNT_OPEN',
  /** 5i: the record resigned and has a payroll account. */
  EmployeeLinkHasPayroll: 'EMPLOYEE_LINK_HAS_PAYROLL',
  /** 5i: the record resigned and has had a payroll account request, in any state (QT-43.7 d). */
  EmployeeLinkHasPayrollRequest: 'EMPLOYEE_LINK_HAS_PAYROLL_REQUEST',
  /** 5i: a payroll request waits for approval (QT-43.7 f). */
  EmployeeLinkHasPendingRequest: 'EMPLOYEE_LINK_HAS_PENDING_REQUEST',
  /**
   * 5i: the last working record of an account that holds accountant, chief accountant, cashier or HR
   * (QT-43.7 h). `mentions`: the names of those it holds.
   */
  EmployeeLinkLastWorkingRecord: 'EMPLOYEE_LINK_LAST_WORKING_RECORD',
  /** 5i: the linked account heads a department marked "Là Bộ phận Nhân sự" (QT-43.7 c). */
  EmployeeLinkHrHead: 'EMPLOYEE_LINK_HR_HEAD',
  /** Đ2c: bank, number and holder all equal the account in use. */
  PayrollAccountUnchanged: 'PAYROLL_ACCOUNT_UNCHANGED',
  /**
   * Sending, step 1: the kind does not fit the record. Only a record without a payroll account is
   * asked to add one; only one with an account to change or remove it.
   */
  PayrollRequestKindMismatch: 'PAYROLL_REQUEST_KIND_MISMATCH',
  /** Bảng 4.8b row 3: the bank of the new account is not one of the catalogue. */
  BankNotInCatalogue: 'BANK_NOT_IN_CATALOGUE',
  /** The upload of a bank document came without a file. */
  BankDocumentRequired: 'BANK_DOCUMENT_REQUIRED',
  /**
   * Đ2h, MSG-CHUNG-27: the content is not what the name says (a PDF, a JPG or a PNG), cannot be read or
   * asks for a password, or the file is not one this caller uploaded and may still attach.
   */
  BankDocumentInvalid: 'BANK_DOCUMENT_INVALID',
  /** Đ2h: the name does not end in .pdf, .jpg, .jpeg or .png. */
  BankDocumentTypeInvalid: 'BANK_DOCUMENT_TYPE_INVALID',
  /** N1a: the resignation date is before the hire date. */
  ResignationBeforeHire: 'RESIGNATION_BEFORE_HIRE',
  /** 5m: the hire date is after the resignation date. `mentions`: the resignation date. */
  HireAfterResignation: 'HIRE_AFTER_RESIGNATION',
  /** L1a: the return date is not after the resignation date. `mentions`: that date. */
  RehireNotAfterResignation: 'REHIRE_NOT_AFTER_RESIGNATION',
  /** X1a: an entry, a balance or a payroll import names the record. */
  EmployeeHasEntries: 'EMPLOYEE_HAS_ENTRIES',
  /** X1b: the record has a payroll account. */
  EmployeeHasPayrollAccount: 'EMPLOYEE_HAS_PAYROLL_ACCOUNT',
  /** X1c: the record has had a payroll request, in any state. */
  EmployeeHasPayrollRequests: 'EMPLOYEE_HAS_PAYROLL_REQUESTS',
  /** X1d: `mentions`: the codes of the records it manages. */
  EmployeeIsManager: 'EMPLOYEE_IS_MANAGER',
  /** X1e: `mentions`: the names of the departments it heads. */
  EmployeeIsDepartmentHead: 'EMPLOYEE_IS_DEPARTMENT_HEAD',
  /** X1f: the record is linked to an account. */
  EmployeeIsLinked: 'EMPLOYEE_IS_LINKED',

  /** Someone else changed the record after the page was loaded. */
  EmployeeChanged: 'EMPLOYEE_CHANGED',
  /** Deleted since the page read it. `mentions`: its code, who deleted it, their role, when. */
  EmployeeRemoved: 'EMPLOYEE_REMOVED',
  /** The action does not fit the record's state now (N1b, N4a, L1b, L3a). */
  EmployeeStateChanged: 'EMPLOYEE_STATE_CHANGED',
  // Warnings that do not block: sent again with the code in `acknowledged` (`EEmployeeWarning`).
  /**
   * Đ2f. `mentions`: the code of the record that uses the account and the name of its company,
   * when the caller holds View of the FIN-01-HR row there; empty otherwise (QT-44.7b a).
   */
  PayrollAccountInUse: 'PAYROLL_ACCOUNT_IN_USE',
  /** Đ2g. `mentions`: the record the account waits for, as for `PAYROLL_ACCOUNT_IN_USE`. */
  PayrollAccountPending: 'PAYROLL_ACCOUNT_PENDING',
  /** N1c. `mentions`: the date. */
  ResignationDateFar: 'RESIGNATION_DATE_FAR',
  /** Step 2. `details`: every reminder at once (`IResignationReminder`), a sentence each. */
  ResignationReminders: 'RESIGNATION_REMINDERS',
  /** Step 3. `mentions`: the code, the day it takes effect, the name of the linked account. */
  ResignationTakesEffect: 'RESIGNATION_TAKES_EFFECT',
  /** A return date that is today or past: the record works again at once. `mentions`: its code. */
  RehireTakesEffect: 'REHIRE_TAKES_EFFECT',
  /** A resignation date marked as a mistake. `mentions`: the code, the date that goes. */
  ResignationMistaken: 'RESIGNATION_MISTAKEN',
  /** X1. `mentions`: the code, the name, the company. */
  EmployeeDeleteIrreversible: 'EMPLOYEE_DELETE_IRREVERSIBLE',
  /** Đ1a, Đ2e: the record already has a request waiting for approval. */
  PayrollRequestPending: 'PAYROLL_REQUEST_PENDING',
  /** Đ3a, D3b: the request was decided or withdrawn first. */
  PayrollRequestClosed: 'PAYROLL_REQUEST_CLOSED',
  /** D3e: the account in use changed after the request was sent. */
  PayrollAccountChangedSinceRequest: 'PAYROLL_ACCOUNT_CHANGED_SINCE_REQUEST',
  /** D3f: the caller is not, or no longer, a valid confirmer of the request (QT-44.9 c). */
  PayrollConfirmerNoLongerValid: 'PAYROLL_CONFIRMER_NO_LONGER_VALID',
  /** D3g: the account of the record's owner is locked: the request can only be rejected. */
  PayrollOwnerLocked: 'PAYROLL_OWNER_LOCKED',

  // FIN-03 partner directory.
  /** Another partner already has this code. `mentions`: the code, unless Finny picked it. */
  PartnerCodeTaken: 'PARTNER_CODE_TAKEN',
  /** `internalCompanyId` names a company that does not exist or is inactive (QT-06). */
  PartnerCompanyUnavailable: 'PARTNER_COMPANY_UNAVAILABLE',
  /**
   * An organization in Vietnam needs a tax code (QT-04 a). Not one an Excel row adds, nor one that
   * had none before the edit.
   */
  PartnerTaxCodeRequired: 'PARTNER_TAX_CODE_REQUIRED',
  /** The tax code is not in the form QT-04 c sets for the partner's kind. */
  PartnerTaxCodeInvalid: 'PARTNER_TAX_CODE_INVALID',
  /** A partner is a customer, a supplier, or both (UC 4.2 step 3). */
  PartnerRoleRequired: 'PARTNER_ROLE_REQUIRED',
  /** Another group already has this code. `mentions`: the code. */
  PartnerGroupCodeTaken: 'PARTNER_GROUP_CODE_TAKEN',
  /** Partners are in the group, so it is not deleted (QT-35 b). `mentions`: how many. */
  PartnerGroupHasPartners: 'PARTNER_GROUP_HAS_PARTNERS',
  /** A group sent in `groupIds` does not exist or is inactive. */
  PartnerGroupUnavailable: 'PARTNER_GROUP_UNAVAILABLE',
  /**
   * The partner was merged into another one: it can no longer change, nor take part in a merge.
   * `mentions`, when the partner is the one asked about: its code, the code of the partner kept.
   */
  PartnerMerged: 'PARTNER_MERGED',
  /**
   * The partner took part in a confirmed merge, kept or merged: it is not deleted, only stopped
   * (UC 4.8 3b, QT-12 a).
   */
  PartnerInConfirmedMerge: 'PARTNER_IN_CONFIRMED_MERGE',
  /**
   * Entries name the partner: it is not deleted, only stopped (UC 4.8 3a, QT-12 a). `mentions`: how
   * many entries.
   */
  PartnerHasEntries: 'PARTNER_HAS_ENTRIES',
  /**
   * The partner is the customer of a project, of any company and in any status: it is not deleted,
   * only stopped (UC 4.8 3f, QT-12 a). No project is named: whoever deletes may have no role at its
   * company.
   */
  PartnerIsProjectCustomer: 'PARTNER_IS_PROJECT_CUSTOMER',
  /**
   * "Khách lẻ", which every company shares, is neither deleted nor merged (QT-37 b; UC 4.8 3d,
   * 4.9 1e).
   */
  PartnerIsWalkIn: 'PARTNER_IS_WALK_IN',
  /** A merge suggestion pairs a partner with itself (UC 4.9 1a). */
  PartnerMergeSamePartner: 'PARTNER_MERGE_SAME_PARTNER',
  /** The two partners differ in "Công ty trong nhóm": they cannot be merged (QT-13.1 b). */
  PartnerMergeBlocked: 'PARTNER_MERGE_BLOCKED',
  /** The two partners' tax codes or identity numbers differ: a verification note is needed (QT-13.2). */
  PartnerMergeVerificationRequired: 'PARTNER_MERGE_VERIFICATION_REQUIRED',
  /** The code typed to confirm is not the code of the partner merged (UC 4.9 3c). */
  PartnerMergeCodeMismatch: 'PARTNER_MERGE_CODE_MISMATCH',
  /** The merge suggestion no longer waits: someone decided on it first. */
  PartnerMergeSuggestionDecided: 'PARTNER_MERGE_SUGGESTION_DECIDED',
  /**
   * The body of an import is larger than `PARTNER_IMPORT_MAX_BODY_BYTES` (UC 4.6 2b): no import
   * was made. More rows than `PARTNER_IMPORT_MAX_ROWS` is `VALIDATION_FAILED`.
   */
  PartnerImportTooLarge: 'PARTNER_IMPORT_TOO_LARGE',
  /** The import row no longer waits for a choice: someone decided on it first. */
  PartnerImportRowDecided: 'PARTNER_IMPORT_ROW_DECIDED',
  /** The partner is inactive: it has to be used again before it is chosen (QT-22 g). */
  PartnerInactive: 'PARTNER_INACTIVE',
  /**
   * The alias came with a merge or is the name the partner had before: it is not taken off by hand
   * (UC 4.3 step 5). `mentions`: the alias.
   */
  PartnerAliasKept: 'PARTNER_ALIAS_KEPT',
  /**
   * The old code is the one a code change replaced, or of a partner merged into it: only the code of
   * an Excel row is taken off by hand (UC 4.3 step 7). `mentions`: the code.
   */
  PartnerOldCodeKept: 'PARTNER_OLD_CODE_KEPT',
  /**
   * The partner still has a balance or a draft, at any company, on the accounts of the role that
   * was unticked: it keeps the role (UC 4.2 S3c, QT-26 e). `details`: `IPartnerRoleHold[]`, by
   * company.
   */
  PartnerRoleInUse: 'PARTNER_ROLE_IN_USE',
  /**
   * A warning, not a refusal (UC 4.7 3d): the partner still has a balance on an account the company
   * stops using for it. Nothing is saved; sent again with `acknowledgeOldBalances`, the setting is.
   * `details`: `IPartnerOldBalance[]`, the receivable account first.
   */
  PartnerOldBalanceLeft: 'PARTNER_OLD_BALANCE_LEFT',
  /**
   * The partner has a code change waiting for approval: no second one until then. A merge does not
   * wait for it: the request of the partner merged is rejected (QT-13.6 a).
   */
  PartnerCodeChangePending: 'PARTNER_CODE_CHANGE_PENDING',
  /** The code change request is closed, or the step the caller named no longer waits. */
  PartnerCodeChangeDecided: 'PARTNER_CODE_CHANGE_DECIDED',
  /** The partner already has this account at this bank. */
  PartnerBankAccountTaken: 'PARTNER_BANK_ACCOUNT_TAKEN',
  /** An inactive bank account cannot be the partner's default one. */
  PartnerBankAccountInactive: 'PARTNER_BANK_ACCOUNT_INACTIVE',
  /** "Ngân hàng nước ngoài" is for a partner marked foreign only (QT-27.1 d). */
  PartnerBankForeignOnly: 'PARTNER_BANK_FOREIGN_ONLY',
  /** More partners match the filters than one export holds: narrow them, by "Ngày tạo" say. */
  PartnerExportTooLarge: 'PARTNER_EXPORT_TOO_LARGE',
  /** "Dùng tệp đã có" for a file the partner holds already (FIN-21 UC-05 E5). */
  PartnerFileAlreadyAttached: 'PARTNER_FILE_ALREADY_ATTACHED',
  /**
   * The upload is not the caller's, was taken by a record already or was dropped since (one nothing
   * takes goes after a day); or the file to use again is not of the same content.
   */
  PartnerFileNotAttachable: 'PARTNER_FILE_NOT_ATTACHABLE',
  /**
   * FIN-02 UC 4.2 4b (MSG-CHUNG-24): the code is a shared account, or an own account of the same
   * company. `mentions`: the code.
   */
  AccountCodeTaken: 'ACCOUNT_CODE_TAKEN',
  /** 4b1: a new shared account has the code of a company's own account. `mentions`: code, company. */
  AccountCodeOwnedByCompany: 'ACCOUNT_CODE_OWNED_BY_COMPANY',
  /** 4c: a company's own account has no parent (QT-06). */
  AccountParentRequired: 'ACCOUNT_PARENT_REQUIRED',
  /** 4f: the child's code does not start with the parent's. `mentions`: the parent's code. */
  AccountCodePrefixMismatch: 'ACCOUNT_CODE_PREFIX_MISMATCH',
  /** 4g: a shared account under an own one. `mentions`: the parent's code, then its company. */
  AccountSharedUnderOwn: 'ACCOUNT_SHARED_UNDER_OWN',
  /** 3b: a child looser than its parent (QT-81). */
  AccountControlLooserThanParent: 'ACCOUNT_CONTROL_LOOSER_THAN_PARENT',
  /** 3c: the manual control level needs the "Đổi chính sách" cell. `mentions`: the company. */
  AccountPolicyChangeDenied: 'ACCOUNT_POLICY_CHANGE_DENIED',
  /** 1b: an active child is left. */
  AccountHasActiveChildren: 'ACCOUNT_HAS_ACTIVE_CHILDREN',
  /**
   * The parent is inactive: no child is added under it (UC 4.2 bước 1), none reactivated under
   * it (2a). `mentions`: the parent's code.
   */
  AccountParentNotActive: 'ACCOUNT_PARENT_NOT_ACTIVE',
  /** The account is no longer in the status the request expects: someone changed it first. */
  AccountStatusChanged: 'ACCOUNT_STATUS_CHANGED',
  /**
   * Someone else saved the account after the form read it (MSG-CHUNG-02). `mentions`: the code, who,
   * their role at the working company (empty when several or none), when (ISO date-time).
   */
  AccountChanged: 'ACCOUNT_CHANGED',
  /** MSG-CHUNG-03: the caller saved it themselves since. `mentions`: the code, when (ISO date-time). */
  AccountChangedByYou: 'ACCOUNT_CHANGED_BY_YOU',
  /** MSG-CHUNG-10: the account was deleted since it was read. `mentions`: as `AccountChanged`. */
  AccountRemoved: 'ACCOUNT_REMOVED',
  /** 3a: a child account or another catalogue uses it (QT-02). */
  AccountInUse: 'ACCOUNT_IN_USE',
  /** 1a (QT-10): the books leave something on it. `details`: one `IAccountBalanceRefusal`. */
  AccountHasBalance: 'ACCOUNT_HAS_BALANCE',
  /** 6a of UC 4.1: the filters leave no account to export. */
  AccountExportEmpty: 'ACCOUNT_EXPORT_EMPTY',
  /**
   * 4d1 (QT-09 c): the parent keeps its cash sources. `mentions`: the parent's code, then the
   * sources, or how many there are.
   */
  AccountParentUsedByCashSource: 'ACCOUNT_PARENT_USED_BY_CASH_SOURCE',
  /**
   * 4d (QT-09 b): the parent has entries; nothing is saved until it is sent again with
   * `acknowledgeParentEntries`. `mentions`: the parent's code, then the child's.
   */
  AccountParentHasEntries: 'ACCOUNT_PARENT_HAS_ENTRIES',

  // FIN-13 journal entries. The three that say so carry the whole list of what is wrong in
  // `details`, each an `IJournalIssue`.
  /** No such entry at the company the session works in. */
  JournalEntryNotFound: 'JOURNAL_ENTRY_NOT_FOUND',
  /**
   * Someone else saved the draft after it was read: the `version` sent is not the current one. Also
   * of a posted entry whose files are attached, detached or described.
   */
  JournalEntryStale: 'JOURNAL_ENTRY_STALE',
  /**
   * Someone changed the entry since it was read (MSG-CHUNG-02): saved or posted the draft (UC 4.2),
   * or amended, cancelled or reversed the posted entry, which is told before anything else that
   * refuses the correction (UC 4.5 4b). `mentions`: its entry number ('' for a draft), then who,
   * the role they did it by ('' when it is not known), when.
   */
  JournalEntryChanged: 'JOURNAL_ENTRY_CHANGED',
  /** The caller did, in another browser tab (MSG-CHUNG-03). `mentions`: its number or '', when. */
  JournalEntryChangedByYou: 'JOURNAL_ENTRY_CHANGED_BY_YOU',
  /**
   * Someone deleted the draft since it was read (MSG-CHUNG-10). `mentions`: who, the role they did
   * it by ('' when it is not known), when.
   */
  JournalEntryRemoved: 'JOURNAL_ENTRY_REMOVED',
  /**
   * The key of a new entry has made one of another content, and makes no second one: it is saved over
   * by naming its version (`replacesVersion`).
   */
  JournalEntryAlreadyMade: 'JOURNAL_ENTRY_ALREADY_MADE',
  /** It is no longer a draft. `mentions`: its status, then its entry number. */
  JournalEntryNotDraft: 'JOURNAL_ENTRY_NOT_DRAFT',
  /** The draft cannot be saved. `details`. */
  JournalEntryInvalid: 'JOURNAL_ENTRY_INVALID',
  /** The entry cannot be posted, or cannot be posted again as amended. `details`. */
  JournalEntryPostBlocked: 'JOURNAL_ENTRY_POST_BLOCKED',
  /** The entry cannot be amended, cancelled or reversed. `details`: `EJournalBlockerCode`. */
  JournalEntryAmendBlocked: 'JOURNAL_ENTRY_AMEND_BLOCKED',
  /** An amendment that changes nothing (UC 4.5, 3b). */
  JournalEntryNoChange: 'JOURNAL_ENTRY_NO_CHANGE',
  /** A draft of a payroll import keeps its posting date and its document type. */
  JournalEntryInPayrollImport: 'JOURNAL_ENTRY_IN_PAYROLL_IMPORT',
  /**
   * "Lập lại bút toán đúng" of a pay whose employee has another for the month already, a draft or an
   * entry in the books: one is enough (UC 4.16, 2i). `mentions`: the employee code, the month,
   * `YYYY-MM`.
   */
  JournalEntryPaidAlready: 'JOURNAL_ENTRY_PAID_ALREADY',
  /** Another write to the books of the company took too long to wait for. Nothing was saved. */
  LedgerBusy: 'LEDGER_BUSY',
  /** A tampering incident is open (QT-31 f). `mentions`: the kind of check, the period. */
  LedgerIncidentOpen: 'LEDGER_INCIDENT_OPEN',
  /** The company has no chief accountant declared (QT-65). */
  ChiefAccountantMissing: 'CHIEF_ACCOUNTANT_MISSING',
  /** FIN-02 is locking the period right now. `mentions`: the period. */
  PeriodLocking: 'PERIOD_LOCKING',
  /**
   * The period is locked: someone with the right reopens it in FIN-02 first (UC 4.16, 2h; UC 4.14,
   * 3a). `mentions`: the period, `YYYY-MM`.
   */
  PeriodLocked: 'PERIOD_LOCKED',
  /**
   * FIN-02 UC 4.4 bước 5, QT-93 e: the period is locked already, by an earlier command or from the
   * start (R08). Nothing changed. `mentions`: the period.
   */
  PeriodAlreadyLocked: 'PERIOD_ALREADY_LOCKED',
  /**
   * 3i: a condition of QT-66 is not met. `details`: the six `IPeriodLockCondition`, numbered 1 to
   * 6, met or not, each not met with the `mentions` of its message.
   */
  PeriodLockConditionsUnmet: 'PERIOD_LOCK_CONDITIONS_UNMET',
  /**
   * 4a: locking would make the reopen request of the previous period expire, and the caller has not
   * confirmed it (the warning line of the lock dialog, then "Khóa kỳ"). `mentions`: the previous period, the period.
   */
  PeriodLockExpiresReopen: 'PERIOD_LOCK_EXPIRES_REOPEN',
  /** Mở lại 1c, Kiểm tra sổ (R28): the period is open. `mentions`: the period. */
  PeriodNotLocked: 'PERIOD_NOT_LOCKED',
  /** Mở lại 1b: a reopen request of the period waits for the CEO. `mentions`: the period. */
  PeriodReopenPending: 'PERIOD_REOPEN_PENDING',
  /**
   * Mở lại 2b (QT-14.1 c, QT-20.1 b): the period lies before the first one kept on Finny; it has
   * no lock to check either. `mentions`: the period, the first period kept on Finny.
   */
  PeriodPreLocked: 'PERIOD_PRE_LOCKED',
  /** Mở lại 2a (QT-20.1 a): a later period is locked. `mentions`: the period locked last. */
  PeriodNotLastLocked: 'PERIOD_NOT_LAST_LOCKED',
  /** Mở lại 3a: no reason, or only spaces, in the dialog "Mở lại kỳ". */
  PeriodReopenReasonRequired: 'PERIOD_REOPEN_REASON_REQUIRED',
  /** FIN-02 2.3 row 9: a reason of a lock or a reopening over 1.000 characters. */
  PeriodLockReasonTooLong: 'PERIOD_LOCK_REASON_TOO_LONG',
  /** A file of a posted entry of a locked period neither comes nor goes (QT-11 f). */
  AttachmentPeriodLocked: 'ATTACHMENT_PERIOD_LOCKED',
  AttachmentReasonRequired: 'ATTACHMENT_REASON_REQUIRED',
  /** Not a voucher file this caller uploaded at this company. */
  AttachmentFileNotAllowed: 'ATTACHMENT_FILE_NOT_ALLOWED',
  /** Balances by party were asked of an account that has none. `mentions`: the account's code. */
  AccountNotPartyTracked: 'ACCOUNT_NOT_PARTY_TRACKED',
  /** The filters leave no line to export from a ledger or a balance table. */
  LedgerExportEmpty: 'LEDGER_EXPORT_EMPTY',
  /** A print of the journal, or of the cancelled entries of a year, would hold no row (4.7, 10b). */
  BookPrintEmpty: 'BOOK_PRINT_EMPTY',
  /** A print would hold more than `BOOK_PRINT_ROWS_MAX` rows. */
  BookPrintTooLong: 'BOOK_PRINT_TOO_LONG',
  /** The ledger of the days asked for holds more than `LEDGER_LINES_MAX` lines: narrow the days. */
  LedgerRangeTooWide: 'LEDGER_RANGE_TOO_WIDE',
  /** The cash line is gone: an amendment of its entry rebuilt the lines. */
  CashFlowLineNotFound: 'CASH_FLOW_LINE_NOT_FOUND',
  /**
   * Someone else changed the indicator of the cash line after it was read (UC 4.14, 4c): nothing is
   * saved. `mentions`: the number of its entry, who, the role they did it by ('' when it is not
   * known), when.
   */
  CashFlowLineStale: 'CASH_FLOW_LINE_STALE',
  /** The caller did, in another browser tab (MSG-CHUNG-03). `mentions`: the number, when. */
  CashFlowLineChangedByYou: 'CASH_FLOW_LINE_CHANGED_BY_YOU',
  /**
   * The parts do not add up to the cash line (UC 4.14, 4a). `mentions`: what the parts add up to,
   * then the amount of the line, in dong (chốt 6b A12).
   */
  CashFlowSplitMismatch: 'CASH_FLOW_SPLIT_MISMATCH',
  /** The entry of the cash line is cancelled, or not posted. */
  CashFlowEntryNotPosted: 'CASH_FLOW_ENTRY_NOT_POSTED',
  /** The indicator chosen is a total line of B03 (UC 4.14, 4b). `mentions`: its code. */
  CashFlowIndicatorIsTotal: 'CASH_FLOW_INDICATOR_IS_TOTAL',
  /** A reversal keeps the indicators of its original (QT-78 f). */
  CashFlowEntryIsReversal: 'CASH_FLOW_ENTRY_IS_REVERSAL',
  DiscrepancyNotFound: 'DISCREPANCY_NOT_FOUND',
  DiscrepancyAlreadyResolved: 'DISCREPANCY_ALREADY_RESOLVED',
  RecalculationRunning: 'RECALCULATION_RUNNING',
  /** A marking carries more than `DISCREPANCY_ATTACHMENT_MAX_COUNT` files (UC 4.13, 8d). */
  DiscrepancyAttachmentLimit: 'DISCREPANCY_ATTACHMENT_LIMIT',
  /** No such import at the company the session works in. */
  PayrollImportNotFound: 'PAYROLL_IMPORT_NOT_FOUND',
  /**
   * Someone else posted or cancelled the import, or posted or deleted one of its drafts, after it
   * was read (MSG-CHUNG-04): the `version` sent is not the current one.
   */
  PayrollImportStale: 'PAYROLL_IMPORT_STALE',
  /**
   * Someone else deleted the import since it was read (MSG-CHUNG-10). `mentions`: its month,
   * `YYYY-MM`, then who, the role they did it by ('' when it is not known), when.
   */
  PayrollImportRemoved: 'PAYROLL_IMPORT_REMOVED',
  /**
   * UC 4.16, 1b. `mentions`: the first and the last day of the catch-up range, as
   * `IAccountingCatchUpRange` holds them; none for a company without one.
   */
  PayrollImportMonthOutOfRange: 'PAYROLL_IMPORT_MONTH_OUT_OF_RANGE',
  /** UC 4.16, 2h: no period is declared for the month. `mentions`: the month, `YYYY-MM`. */
  PayrollImportMonthWithoutPeriod: 'PAYROLL_IMPORT_MONTH_WITHOUT_PERIOD',
  /**
   * An account of the form takes no line any more: it was stopped, or divided, since the form was
   * opened. Answered inside `fieldErrors`. `mentions`: its code, then the account below it to
   * choose instead when there is one.
   */
  PayrollImportAccountUnusable: 'PAYROLL_IMPORT_ACCOUNT_UNUSABLE',
  /** UC 4.16, 2a: nothing of the file is taken in. `details`: the one `IPayrollFileIssue`. */
  PayrollImportFileInvalid: 'PAYROLL_IMPORT_FILE_INVALID',
  /** Only an import none of whose entries was posted is deleted, and one with drafts posted. */
  PayrollImportNotDraft: 'PAYROLL_IMPORT_NOT_DRAFT',
  /** Only an import posted, in part too, is cancelled. */
  PayrollImportNotPosted: 'PAYROLL_IMPORT_NOT_POSTED',
  /** UC 4.16, 5a: no draft could be posted. `details`: as `IPostedPayrollImport.issues`. */
  PayrollImportPostBlocked: 'PAYROLL_IMPORT_POST_BLOCKED',
  /** UC 4.16, 7c. `details`: an `IJournalIssue` of an `EJournalBlockerCode` for each period locked. */
  PayrollImportCancelBlocked: 'PAYROLL_IMPORT_CANCEL_BLOCKED',
  /** UC 4.17, 2a: nothing of the file is taken in. `details`: the one `IEntryImportFileIssue`. */
  EntryImportFileInvalid: 'ENTRY_IMPORT_FILE_INVALID',
  /**
   * No such check of a catch-up file at the company the session works in: the file is gone a day
   * after it was sent, or the import made of it was deleted.
   */
  EntryImportCheckNotFound: 'ENTRY_IMPORT_CHECK_NOT_FOUND',
  /** No such import at the company the session works in. */
  EntryImportNotFound: 'ENTRY_IMPORT_NOT_FOUND',
  /**
   * MSG-CHUNG-04: someone else made the import of the file, or acted on the import or on a draft
   * chosen to take rows, after it was read.
   */
  EntryImportStale: 'ENTRY_IMPORT_STALE',
  /**
   * Someone else deleted the import since it was read (MSG-CHUNG-10). `mentions`: the name of its
   * file, then who, the role they did it by ('' when it is not known), when.
   */
  EntryImportRemoved: 'ENTRY_IMPORT_REMOVED',
  /**
   * UC 4.17, 7c: an entry of the import cannot be cancelled, so none is. `mentions`: the name of its
   * file. `details`: an `IJournalIssue` of an `EJournalBlockerCode` for each period locked, then one
   * for each entry kept in the books for another reason.
   */
  EntryImportCancelBlocked: 'ENTRY_IMPORT_CANCEL_BLOCKED',
  /** 4.7 11a: no entry of the period is closed in the MISA version. */
  MisaExportNothingToExport: 'MISA_EXPORT_NOTHING_TO_EXPORT',
  /** 4.7 11d: `onlyNew`, and every closed entry of the period is in an export already. */
  MisaExportNothingNew: 'MISA_EXPORT_NOTHING_NEW',
  /** An entry changed while the file was made: ask for the export again. */
  MisaExportStale: 'MISA_EXPORT_STALE',
  // FIN-13 the MISA version of the books (UC 4.18 to 4.20).
  /**
   * 4.18 2a (MSG-CHUNG-11): the original was cancelled, so the entry is no longer in that version.
   * `mentions`: its number.
   */
  MisaEntryNotFound: 'MISA_ENTRY_NOT_FOUND',
  /**
   * 4.18 4d, 4.19 4a, 4.20 3b (MSG-CHUNG-02): someone else changed the entry in that version, or
   * changed its original, since it was read. `mentions`: its number, who, their role at the working
   * company (empty when several or none), when (ISO date-time).
   */
  MisaEntryChanged: 'MISA_ENTRY_CHANGED',
  /** MSG-CHUNG-03: the caller made that change. `mentions`: the number, when (ISO date-time). */
  MisaEntryChangedByYou: 'MISA_ENTRY_CHANGED_BY_YOU',
  /**
   * MSG-CHUNG-04: someone else has chosen between the two contents already (4.20 3c), or has closed
   * the entry since the list was read (4.19).
   */
  MisaEntryHandled: 'MISA_ENTRY_HANDLED',
  /** The original changed after the entry was edited: UC 4.20 goes first. `mentions`: its number. */
  MisaEntryNeedsReview: 'MISA_ENTRY_NEEDS_REVIEW',
  /** 4.19 3a: every entry of the list was left open, or there was none. */
  MisaClosingNothingToClose: 'MISA_CLOSING_NOTHING_TO_CLOSE',
  /** FIN-02 UC 4.3 5a: the company has this year. `mentions`: the company, the year. */
  FiscalYearTaken: 'FISCAL_YEAR_TAKEN',
  /** 5b: the start is not the day after the last year ends. `mentions`: that day, the last year. */
  FiscalYearStartNotContiguous: 'FISCAL_YEAR_START_NOT_CONTIGUOUS',
  /** 5b, QT-13 e. `mentions`: the company, its first year, the year asked for. */
  FiscalYearBeforeFirst: 'FISCAL_YEAR_BEFORE_FIRST',
  /** 5f: the year is not the year of the end date. `mentions`: the year, the end date. */
  FiscalYearEndMismatch: 'FISCAL_YEAR_END_MISMATCH',
  /** 5e: a later year does not start on the first day of a quarter. */
  FiscalYearStartNotQuarter: 'FISCAL_YEAR_START_NOT_QUARTER',
  /** 5c: a later year is not twelve months long. `mentions`: the end date that makes it so. */
  FiscalYearNotTwelveMonths: 'FISCAL_YEAR_NOT_TWELVE_MONTHS',
  /** 5d: the first year is longer than 15 months. */
  FirstFiscalYearTooLong: 'FIRST_FISCAL_YEAR_TOO_LONG',
  /** 5d: the first year is shorter than 90 days. `mentions`: the end date to choose. */
  FirstFiscalYearTooShort: 'FIRST_FISCAL_YEAR_TOO_SHORT',
  /** 5d: the first year does not end on the last day of a quarter. `mentions`: the end date. */
  FirstFiscalYearEndNotQuarter: 'FIRST_FISCAL_YEAR_END_NOT_QUARTER',
  /** 5d, 5e1: the first year is unusual and the caller has not confirmed it yet. Nothing is saved. */
  FirstFiscalYearConfirmationRequired: 'FIRST_FISCAL_YEAR_CONFIRMATION_REQUIRED',
  FiscalYearEndNotAfterStart: 'FISCAL_YEAR_END_NOT_AFTER_START',
  /** The file is not one the caller uploaded, or a record holds it already. */
  FiscalYearFileNotAttachable: 'FISCAL_YEAR_FILE_NOT_ATTACHABLE',
  /** 1a: the year no longer meets the next one. `mentions`: the year, the next year. */
  FiscalYearGapWithNext: 'FISCAL_YEAR_GAP_WITH_NEXT',
  /** 1b: the year no longer meets the one before. `mentions`: the year, the year before. */
  FiscalYearGapWithPrevious: 'FISCAL_YEAR_GAP_WITH_PREVIOUS',
  /** 3a: the issue date is not after the year's end, or lies in the future. */
  FsIssuedOnInvalid: 'FS_ISSUED_ON_INVALID',
  /** 3b: an issue date once filled is never cleared. */
  FsIssuedOnCannotClear: 'FS_ISSUED_ON_CANNOT_CLEAR',
  /**
   * UC 4.3 ngoại lệ 3c: the filled issue date or the statements file it holds changes only once
   * the CEO confirms it. Nothing saved: send it again with the reason of the send dialog
   * (`approvalReason`). `mentions`: the year.
   */
  FsIssueChangeNeedsApproval: 'FS_ISSUE_CHANGE_NEEDS_APPROVAL',
  /** QT-93 h: the field is locked by a rule (QT-14.1 e, QT-15 c, an issue date already filled). */
  FiscalYearFieldLocked: 'FISCAL_YEAR_FIELD_LOCKED',
  /**
   * QT-14.1 a: only the chief accountant chooses the first period kept on Finny. Anyone else keeps
   * the saved period, or takes the first of the year when the year or its dates change.
   */
  FirstPeriodChiefAccountantOnly: 'FIRST_PERIOD_CHIEF_ACCOUNTANT_ONLY',
  /** The first period is not the first day of a period of the year. */
  FirstPeriodOutsideYear: 'FIRST_PERIOD_OUTSIDE_YEAR',
  /** 4a: the year has policy choices or a period lock history. `mentions`: the year. */
  FiscalYearHasData: 'FISCAL_YEAR_HAS_DATA',
  /** 4b: the year lies between two others. */
  FiscalYearBetweenYears: 'FISCAL_YEAR_BETWEEN_YEARS',
  /**
   * Someone else changed the year after the form read it. `mentions`: the year, who changed it,
   * their role at the company (an ECompanyRole code, empty when they hold several or none), when
   * (ISO date-time).
   */
  FiscalYearChanged: 'FISCAL_YEAR_CHANGED',
  /** Someone else deleted the year after the form read it. `mentions`: as `FiscalYearChanged`. */
  FiscalYearRemoved: 'FISCAL_YEAR_REMOVED',
  /**
   * UC 4.2 nhánh 1c: entries in use of other catalogues use the account. `mentions`: its code.
   * `details`: an `IAccountCatalogueUse` for each kind there is, in the order the sentence names them.
   */
  AccountUsedByCatalogues: 'ACCOUNT_USED_BY_CATALOGUES',
  /** FIN-02 UC 4.13 2a (MSG-CHUNG-24). `mentions`: the code. */
  CurrencyCodeTaken: 'CURRENCY_CODE_TAKEN',
  /** 2b: only VND is the base currency (QT-52 b). */
  CurrencyBaseOnlyVnd: 'CURRENCY_BASE_ONLY_VND',
  /** Issue #25 câu 2: VND keeps the base currency mark. */
  CurrencyBaseFlagLocked: 'CURRENCY_BASE_FLAG_LOCKED',
  /** 2c. */
  CurrencyBaseCannotDeactivate: 'CURRENCY_BASE_CANNOT_DEACTIVATE',
  /** Issue #25 câu 1. */
  CurrencyBaseCannotDelete: 'CURRENCY_BASE_CANNOT_DELETE',
  /** 2g: an active cash source uses it (mentions: code, source code). */
  CurrencyUsedByActiveCashSource: 'CURRENCY_USED_BY_ACTIVE_CASH_SOURCE',
  /** Issue #19: a cash source waiting for the CEO uses it (mentions: code, source code). */
  CurrencyUsedByPendingCashSource: 'CURRENCY_USED_BY_PENDING_CASH_SOURCE',
  /** 2d (QT-02). */
  CurrencyInUse: 'CURRENCY_IN_USE',
  /** Issue #25 câu 3: the code is never changed. */
  CurrencyCodeLocked: 'CURRENCY_CODE_LOCKED',
  /** Issue #25 câu 4: the decimals of a used currency (mentions: code). */
  CurrencyDecimalsLocked: 'CURRENCY_DECIMALS_LOCKED',
  /** FIN-01 mục 6 dòng 12: someone changed the status first. */
  CurrencyStatusChanged: 'CURRENCY_STATUS_CHANGED',
  // FIN-02 expense items (UC 4.8, 4.9). `mentions` are named on each code.
  /** 5b (mentions: the code). */
  ExpenseItemCodeTaken: 'EXPENSE_ITEM_CODE_TAKEN',
  /** 5b1: the name is the name of another item (mentions: its code, its name). */
  ExpenseItemNameTaken: 'EXPENSE_ITEM_NAME_TAKEN',
  /** 5b1, the other item is inactive (mentions: its code, its name). */
  ExpenseItemNameTakenInactive: 'EXPENSE_ITEM_NAME_TAKEN_INACTIVE',
  /** 5c: the parent is an item of level 2. */
  ExpenseItemParentNotGroup: 'EXPENSE_ITEM_PARENT_NOT_GROUP',
  /** QT-93 g: nothing new under an inactive group (mentions: its code). */
  ExpenseItemParentInactive: 'EXPENSE_ITEM_PARENT_INACTIVE',
  /** 5d. */
  ExpenseItemCostElementRequired: 'EXPENSE_ITEM_COST_ELEMENT_REQUIRED',
  /** 5e. */
  ExpenseItemAccountNotForNature: 'EXPENSE_ITEM_ACCOUNT_NOT_FOR_NATURE',
  /** 5g. */
  ExpenseItemOtherNeeds811: 'EXPENSE_ITEM_OTHER_NEEDS_811',
  /** QT-02 b: a stopped account is not chosen anew (mentions: the account). */
  ExpenseItemAccountInactive: 'EXPENSE_ITEM_ACCOUNT_INACTIVE',
  /** QT-04: the suggested account is not a shared one. */
  ExpenseItemAccountNotShared: 'EXPENSE_ITEM_ACCOUNT_NOT_SHARED',
  /** 5f. */
  ExpenseItemDocumentNameTaken: 'EXPENSE_ITEM_DOCUMENT_NAME_TAKEN',
  /** Sửa 1a (QT-41 c). */
  ExpenseItemActiveIncomplete: 'EXPENSE_ITEM_ACTIVE_INCOMPLETE',
  /** Sửa 1a of an item that is not deductible: its documents are not asked for (QT-41 c). */
  ExpenseItemActiveNotDeductibleIncomplete: 'EXPENSE_ITEM_ACTIVE_NOT_DEDUCTIBLE_INCOMPLETE',
  /** QT-02: the code of a used item. */
  ExpenseItemCodeLocked: 'EXPENSE_ITEM_CODE_LOCKED',
  /** QT-93 h, issue #41: the code of an item Finny loads. */
  ExpenseItemSystemLocked: 'EXPENSE_ITEM_SYSTEM_LOCKED',
  /** Sửa, xóa 2c: the code or the deletion of the groups CP, NS (mentions: the name of the group). */
  ExpenseItemSystemGroupLocked: 'EXPENSE_ITEM_SYSTEM_GROUP_LOCKED',
  /** Sửa, xóa 2c (QT-38 d). */
  ExpenseItemProjectCostLocked: 'EXPENSE_ITEM_PROJECT_COST_LOCKED',
  /** Ngừng dùng 1c (QT-38 d). */
  ExpenseItemProjectCostCannotDeactivate: 'EXPENSE_ITEM_PROJECT_COST_CANNOT_DEACTIVATE',
  /** Xóa 2a (QT-02). */
  ExpenseItemInUse: 'EXPENSE_ITEM_IN_USE',
  /** Xóa 2b (mentions: the group, how many items it has). */
  ExpenseItemGroupHasItems: 'EXPENSE_ITEM_GROUP_HAS_ITEMS',
  /** 2a (mentions: the code, then the EExpenseItemMissing values). */
  ExpenseItemActivationIncomplete: 'EXPENSE_ITEM_ACTIVATION_INCOMPLETE',
  /** 2b (mentions: the group). */
  ExpenseItemParentNotActive: 'EXPENSE_ITEM_PARENT_NOT_ACTIVE',
  /** Ngừng dùng 1a (mentions: the group, how many of its items are active). */
  ExpenseItemGroupHasActiveItems: 'EXPENSE_ITEM_GROUP_HAS_ACTIVE_ITEMS',
  /** Dùng lại 3a (mentions: as `ExpenseItemActivationIncomplete`). */
  ExpenseItemReactivationIncomplete: 'EXPENSE_ITEM_REACTIVATION_INCOMPLETE',
  /** Dùng lại 3b (mentions: the group). */
  ExpenseItemParentStopped: 'EXPENSE_ITEM_PARENT_STOPPED',
  /** QT-93 e: the item is no longer in the status the action starts from (mentions: code, status). */
  ExpenseItemStatusChanged: 'EXPENSE_ITEM_STATUS_CHANGED',
  /**
   * Someone else saved the item after the form read it. `mentions`: the code, who, their role at
   * the working company (empty when several or none), when (ISO date-time).
   */
  ExpenseItemChanged: 'EXPENSE_ITEM_CHANGED',
  /** MSG-CHUNG-03: the caller saved it themselves since. `mentions`: the code, when (ISO date-time). */
  ExpenseItemChangedByYou: 'EXPENSE_ITEM_CHANGED_BY_YOU',
  /** MSG-CHUNG-10: the item was deleted since it was read. `mentions`: as `ExpenseItemChanged`. */
  ExpenseItemRemoved: 'EXPENSE_ITEM_REMOVED',
  // FIN-02 projects and their sub items (UC 4.15). `mentions` are named on each code.
  /** 3a (QT-57 a; mentions: the code). The company is the working one. */
  ProjectCodeTaken: 'PROJECT_CODE_TAKEN',
  /** 3c, sent around the form (mentions: the field, `code` or `name`). */
  ProjectFieldRequired: 'PROJECT_FIELD_REQUIRED',
  /** FIN-02 mục 2.3 dòng 15: the code has a character outside the rule. */
  ProjectCodeInvalid: 'PROJECT_CODE_INVALID',
  /** As `ProjectFieldRequired`, for a sub item. */
  ProjectSubItemFieldRequired: 'PROJECT_SUB_ITEM_FIELD_REQUIRED',
  /** As `ProjectCodeInvalid`, for a sub item. */
  ProjectSubItemCodeInvalid: 'PROJECT_SUB_ITEM_CODE_INVALID',
  /** 3b. */
  ProjectEndBeforeStart: 'PROJECT_END_BEFORE_START',
  /** 4.15 bước 2: the customer is not an active partner marked as customer. */
  ProjectCustomerNotSelectable: 'PROJECT_CUSTOMER_NOT_SELECTABLE',
  /** Bảng 4.15 dòng 4: a project with journal entries keeps a customer (mentions: the code). */
  ProjectCustomerRequired: 'PROJECT_CUSTOMER_REQUIRED',
  /** Bảng 4.15 dòng 5: the manager is not an active user of the working company. */
  ProjectManagerNotSelectable: 'PROJECT_MANAGER_NOT_SELECTABLE',
  /** QT-93 h: the code of a project with journal entries. */
  ProjectCodeLocked: 'PROJECT_CODE_LOCKED',
  /** 4.15 hạng mục con bước 4: a closed project and its sub items change their name only. */
  ProjectClosedNameOnly: 'PROJECT_CLOSED_NAME_ONLY',
  /** 5a (QT-58 b). */
  ProjectInUse: 'PROJECT_IN_USE',
  /** QT-93 e: the project is no longer in the status the action starts from (mentions: code, status). */
  ProjectStatusChanged: 'PROJECT_STATUS_CHANGED',
  /** 3d (QT-40 b): a journal line names an internal project. */
  ProjectWithoutCustomer: 'PROJECT_WITHOUT_CUSTOMER',
  /** Hạng mục con 1a (mentions: the project code). */
  ProjectSubItemCodeTaken: 'PROJECT_SUB_ITEM_CODE_TAKEN',
  /** Hạng mục con 1b (mentions: the name of the other sub item, the project code). */
  ProjectSubItemNameTaken: 'PROJECT_SUB_ITEM_NAME_TAKEN',
  /** Hạng mục con 1c (mentions: the project code). */
  ProjectClosed: 'PROJECT_CLOSED',
  /** Hạng mục con 1d (mentions: the project code). */
  ProjectInternal: 'PROJECT_INTERNAL',
  /** Hạng mục con 1e. */
  ProjectSubItemCostTypeRequired: 'PROJECT_SUB_ITEM_COST_TYPE_REQUIRED',
  /** Hạng mục con 1f (mentions: code, name, EExpenseItemStatus of the cost type). */
  ProjectSubItemCostTypeNotActive: 'PROJECT_SUB_ITEM_COST_TYPE_NOT_ACTIVE',
  /** Hạng mục con 1h: "Chi phí cho dự án" or a group. */
  ProjectSubItemCostTypeNotItem: 'PROJECT_SUB_ITEM_COST_TYPE_NOT_ITEM',
  /** QT-93 h: the code of a used sub item. */
  ProjectSubItemCodeLocked: 'PROJECT_SUB_ITEM_CODE_LOCKED',
  /** QT-02, MSG-CHUNG-55: a used sub item is stopped, not deleted. */
  ProjectSubItemInUse: 'PROJECT_SUB_ITEM_IN_USE',
  /** QT-93 e (mentions: name, status). */
  ProjectSubItemStatusChanged: 'PROJECT_SUB_ITEM_STATUS_CHANGED',
  // FIN-02 lookup of old MISA accounts (UC 4.6). `mentions` are named on each code.
  /** 3b, in `fieldErrors` (mentions: the code of the row). */
  MisaAccountFinnyRequired: 'MISA_ACCOUNT_FINNY_REQUIRED',
  /**
   * 3a, in `fieldErrors`. `mentions`: the code chosen, then the account to choose instead when there
   * is one (issue #65); empty when the working company does not see the account.
   */
  MisaAccountFinnyUnusable: 'MISA_ACCOUNT_FINNY_UNUSABLE',
  /**
   * MSG-CHUNG-02. `mentions`: the code of the row, who changed it, their role at the working company
   * (empty when several or none), when (ISO date-time).
   */
  MisaAccountChanged: 'MISA_ACCOUNT_CHANGED',
  /** MSG-CHUNG-03. `mentions`: the code of the row, when (ISO date-time). */
  MisaAccountChangedByYou: 'MISA_ACCOUNT_CHANGED_BY_YOU',
  /** QT-27 b, QT-93 h: the list of old MISA accounts is seeded and never changes. */
  MisaAccountLocked: 'MISA_ACCOUNT_LOCKED',
  /** Bước 5: no row under the filter. */
  MisaAccountExportEmpty: 'MISA_ACCOUNT_EXPORT_EMPTY',
  /**
   * FIN-21 4.9 1a: the same change of the record already waits (QT-37.7). `mentions`: the
   * `EApprovalTargetType` of the record, its label (MSG-CHUNG-09).
   */
  ApprovalAlreadyPending: 'APPROVAL_ALREADY_PENDING',
  /** 1c: nobody else is CEO in the group to decide (QT-36.3 c). */
  ApprovalNoDecider: 'APPROVAL_NO_DECIDER',
  /**
   * 1d: the record waits for the CEO and is locked (QT-37.1). `mentions`: the
   * `EApprovalTargetType` of the record, its label, the `EApprovalBlockedAction` refused.
   */
  ApprovalTargetLocked: 'APPROVAL_TARGET_LOCKED',
  /** 6f: the request was handled by another click first. */
  ApprovalAlreadyHandled: 'APPROVAL_ALREADY_HANDLED',
  /** Rút đề nghị 2b: the CEO decided first (QT-83 c). */
  ApprovalWithdrawDecided: 'APPROVAL_WITHDRAW_DECIDED',
  /** 6b: a rejection needs a note (QT-37.5). */
  ApprovalNoteRequired: 'APPROVAL_NOTE_REQUIRED',
  /** 6e: the company of the request is inactive. `mentions`: its name. */
  ApprovalCompanyInactive: 'APPROVAL_COMPANY_INACTIVE',
  /** Issue #21 câu 7: only the requester withdraws. */
  ApprovalNotRequester: 'APPROVAL_NOT_REQUESTER',
  /** 6a, issue #82: wrong passwords locked the requester for a while; it can wait for them. */
  ApprovalRequesterTemporarilyLocked: 'APPROVAL_REQUESTER_TEMPORARILY_LOCKED',
  /** 6a: the requester is locked or gone; the request can only be rejected. */
  ApprovalRequesterInactive: 'APPROVAL_REQUESTER_INACTIVE',
  /**
   * 6a, issue #21 câu 4, FIN-02 UC 4.4 Mở lại 4b: the requester no longer holds the cell of the
   * change. `mentions`: the requester's name, their role at the company (an ECompanyRole code,
   * empty when they hold none there), the company's name.
   */
  ApprovalRequesterLacksPermission: 'APPROVAL_REQUESTER_LACKS_PERMISSION',
  /** 6a, issue #21 câu 1. `mentions`: the custodian's name, the company. */
  ApprovalCustodianIneligible: 'APPROVAL_CUSTODIAN_INELIGIBLE',
  /** 6a, issue #21 câu 2. `mentions`: the account code. */
  ApprovalAccountUnusable: 'APPROVAL_ACCOUNT_UNUSABLE',
  /** 6a, issue #21 câu 3. `mentions`: the currency code. */
  ApprovalCurrencyInactive: 'APPROVAL_CURRENCY_INACTIVE',
  /** Xác nhận 2c (QT-59 g): something came in since the stop was asked for. `mentions`: the source. */
  ApprovalCashSourceHasBalance: 'APPROVAL_CASH_SOURCE_HAS_BALANCE',
  /** FIN-21 4.9 bước 2: no reason, or only spaces (kiểm thêm #5). */
  ApprovalReasonRequired: 'APPROVAL_REASON_REQUIRED',
  ApprovalReasonTooLong: 'APPROVAL_REASON_TOO_LONG',
  /** An evidence file this caller did not upload, or one a record already holds. */
  ApprovalFileNotAttachable: 'APPROVAL_FILE_NOT_ATTACHABLE',
  /**
   * FIN-01 mục 6 dòng 4: a file over 20 MB (FIN-02 4.16 3l, FIN-21 kiểm thêm #11), or over the
   * smaller limit of its route (FIN-13 4.17 2a: 10 MB).
   */
  UploadFileTooLarge: 'UPLOAD_FILE_TOO_LARGE',
  /** The file storage did not keep the file (3m, FIN-21 kiểm thêm #11). */
  UploadFileNotStored: 'UPLOAD_FILE_NOT_STORED',
  /** MSG-CHUNG-28: the name does not end as one of the files taken (mentions: the name). */
  UploadFileTypeNotAllowed: 'UPLOAD_FILE_TYPE_NOT_ALLOWED',
  /** MSG-CHUNG-27: not what its name says, or it cannot be opened. */
  UploadFileInvalid: 'UPLOAD_FILE_INVALID',
  /**
   * A workbook to be read (FIN-13 UC 4.16 and 4.17, 2a) that Excel opens and Finny cannot read, as
   * another program wrote it. Saved again in Excel, it can. `mentions`: the name, here and below.
   */
  UploadWorkbookUnreadable: 'UPLOAD_WORKBOOK_UNREADABLE',
  /** As above, for one made too heavy to read by a cell filled in far away from its table. */
  UploadWorkbookTooHeavy: 'UPLOAD_WORKBOOK_TOO_HEAVY',
  /** As above, for one that a password opens. */
  UploadWorkbookLocked: 'UPLOAD_WORKBOOK_LOCKED',
  /** UC 4.2 nhánh 1c, issue #25 câu 9: a cash source waiting for the CEO uses the account. */
  AccountUsedByPendingCashSource: 'ACCOUNT_USED_BY_PENDING_CASH_SOURCE',
  /** FIN-02 UC 4.16 3a (MSG-CHUNG-24). `mentions`: the code, the company. */
  CashSourceCodeTaken: 'CASH_SOURCE_CODE_TAKEN',
  /** 3h. */
  CashSourceNameRequired: 'CASH_SOURCE_NAME_REQUIRED',
  /** 3j. */
  CashSourceAccountRequired: 'CASH_SOURCE_ACCOUNT_REQUIRED',
  /** 3b (QT-60). */
  CashSourceAccountNotCash: 'CASH_SOURCE_ACCOUNT_NOT_CASH',
  /** 3i, issue #22. */
  CashSourceAccountMismatch: 'CASH_SOURCE_ACCOUNT_MISMATCH',
  /** 3c. */
  CashSourceBankRequired: 'CASH_SOURCE_BANK_REQUIRED',
  /** 3d. */
  CashSourceAmountNegative: 'CASH_SOURCE_AMOUNT_NEGATIVE',
  /** 3e. */
  CashSourceMaxBalanceRequired: 'CASH_SOURCE_MAX_BALANCE_REQUIRED',
  /** 3g, Đổi người giữ quỹ 2a. `mentions`: the company, then `DUAL` or `CASHIER`. */
  CashSourceCustodianIneligible: 'CASH_SOURCE_CUSTODIAN_INELIGIBLE',
  /** 3k, same company. `mentions`: the source that has the number. */
  CashSourceAccountNumberTaken: 'CASH_SOURCE_ACCOUNT_NUMBER_TAKEN',
  /** Issue #21 câu 5. `mentions`: the currency. */
  CashSourceCurrencyUnusable: 'CASH_SOURCE_CURRENCY_UNUSABLE',
  /** Issue #21 câu 6. `mentions`: the account code. */
  CashSourceAccountUnusable: 'CASH_SOURCE_ACCOUNT_UNUSABLE',
  /** Sửa 1a (QT-59 f). `mentions`: the source, then each locked field changed. */
  CashSourceFieldLocked: 'CASH_SOURCE_FIELD_LOCKED',
  /** Issue #23, #25 câu 10. */
  CashSourceCodeLocked: 'CASH_SOURCE_CODE_LOCKED',
  /** Issue #20, #25 câu 5. `mentions`: the source. */
  CashSourceInactiveLocked: 'CASH_SOURCE_INACTIVE_LOCKED',
  /** Issue #25 câu 6. `mentions`: the custodian, the source. */
  CashSourceSameCustodian: 'CASH_SOURCE_SAME_CUSTODIAN',
  /** Issue #25 câu 7. `mentions`: the source, the currency. */
  CashSourceReactivateCurrencyInactive: 'CASH_SOURCE_REACTIVATE_CURRENCY_INACTIVE',
  /** Issue #25 câu 8. `mentions`: the source, the account code. */
  CashSourceReactivateAccountUnusable: 'CASH_SOURCE_REACTIVATE_ACCOUNT_UNUSABLE',
  /** FIN-01 mục 6 dòng 12. */
  CashSourceStatusChanged: 'CASH_SOURCE_STATUS_CHANGED',
  /** Xóa 4a (QT-02). */
  CashSourceInUse: 'CASH_SOURCE_IN_USE',
  /**
   * Ngừng dùng 3a (QT-59 g): the books leave something in it. `mentions`: the source, the amount,
   * its currency and the decimals of that one; dong before what is left in a foreign currency.
   */
  CashSourceHasBalance: 'CASH_SOURCE_HAS_BALANCE',
  /** FIN-02 UC 4.7 Quy chế 3a (QT-34 a, MSG-CHUNG-24). `mentions`: the number, the company. */
  RegulationDocumentNoTaken: 'REGULATION_DOCUMENT_NO_TAKEN',
  /** Quy chế 3d. */
  RegulationIssuedInFuture: 'REGULATION_ISSUED_IN_FUTURE',
  /** Quy chế 3e. */
  RegulationAppliesBeforeIssued: 'REGULATION_APPLIES_BEFORE_ISSUED',
  /** Quy chế 3b (QT-34 b). */
  RegulationReferencedByPolicy: 'REGULATION_REFERENCED_BY_POLICY',
  /**
   * Quy chế 3b (QT-34 b). `mentions`: the regulation, the smallest account code, then how many
   * other accounts rest on it when there are any.
   */
  RegulationReferencedByAccount: 'REGULATION_REFERENCED_BY_ACCOUNT',
  /** A signed file this caller did not upload, or one a record already holds. */
  RegulationFileNotAttachable: 'REGULATION_FILE_NOT_ATTACHABLE',
  /** QT-93 h: the number, topic or start date of a referenced regulation. */
  RegulationFieldLocked: 'REGULATION_FIELD_LOCKED',
  /** Lựa chọn 5a (QT-35 c). */
  PolicyRegulationRequired: 'POLICY_REGULATION_REQUIRED',
  /** Lựa chọn 5e (QT-35 e). */
  PolicyReasonRequired: 'POLICY_REASON_REQUIRED',
  /**
   * Mục 2.3 dòng 9 (MSG-CHUNG-21): "Lý do" of a policy choice over 1.000 characters, sent around
   * the form.
   */
  PolicyReasonTooLong: 'POLICY_REASON_TOO_LONG',
  /** Lựa chọn 5c (QT-35 b). */
  PolicyLegalBasisRequired: 'POLICY_LEGAL_BASIS_REQUIRED',
  /** Bảng 4.7b (MSG-CHUNG-21): a value over 500 characters, sent around the form. */
  PolicyValueTooLong: 'POLICY_VALUE_TOO_LONG',
  /** Issue #26: dòng 4 not above 0. */
  PolicyAmountNotPositive: 'POLICY_AMOUNT_NOT_POSITIVE',
  /** Issue #26: dòng 5 outside 1 to 36. */
  PolicyMonthsOutOfRange: 'POLICY_MONTHS_OUT_OF_RANGE',
  /** QT-93 h: dòng 1 and 10 are never changed (issue #26, QT-91 f). */
  PolicyFixed: 'POLICY_FIXED',
  /** A choice of a year nobody applied yet: "Áp dụng cho năm" first. */
  PolicyYearNotApplied: 'POLICY_YEAR_NOT_APPLIED',
  /** "Áp dụng cho năm" a second time. */
  PolicyYearAlreadyApplied: 'POLICY_YEAR_ALREADY_APPLIED',
  /** 5b (QT-36 a): applied, with an entry posted in the year (mentions: the year, the next one). */
  PolicyYearLocked: 'POLICY_YEAR_LOCKED',
  /**
   * MSG-CHUNG-02: someone else saved the choice after it was read. `mentions`: its key, the year,
   * then who, their role at the working company (empty when several or none), when (ISO date-time).
   */
  PolicyChoiceChanged: 'POLICY_CHOICE_CHANGED',
  /** MSG-CHUNG-03: the caller saved it themselves since. `mentions`: its key, the year, when. */
  PolicyChoiceChangedByYou: 'POLICY_CHOICE_CHANGED_BY_YOU',
  /** Tham số 3a. `mentions`: the setting key. */
  ControlValueOutOfRange: 'CONTROL_VALUE_OUT_OF_RANGE',
  /** Tham số 3a, confirmation off: no reason. */
  ControlReasonRequired: 'CONTROL_REASON_REQUIRED',
  /** Mục 2.3 dòng 9 (MSG-CHUNG-21), confirmation off: over 1.000 characters. */
  ControlReasonTooLong: 'CONTROL_REASON_TOO_LONG',
  /** Lựa chọn của Tổng giám đốc 2a (QT-88 b). `mentions`: the company. */
  CeoOptionNotCeo: 'CEO_OPTION_NOT_CEO',
  /** A parameter key sent to the CEO options route, or the other way round. */
  ControlSettingWrongGroup: 'CONTROL_SETTING_WRONG_GROUP',
  /**
   * MSG-CHUNG-02, a parameter or a CEO option. `mentions`: its key, then who, their role, when, as
   * `PolicyChoiceChanged`.
   */
  ControlSettingChanged: 'CONTROL_SETTING_CHANGED',
  /** MSG-CHUNG-03. `mentions`: its key, when. */
  ControlSettingChangedByYou: 'CONTROL_SETTING_CHANGED_BY_YOU',
  /** UC 4.2 nhánh 4e (QT-12): the company has no regulation on accounts; save anyway or declare. */
  AccountRegulationMissing: 'ACCOUNT_REGULATION_MISSING',
  /** UC 4.2 luồng sửa 3a (QT-11 c). */
  AccountUnlockRegulationRequired: 'ACCOUNT_UNLOCK_REGULATION_REQUIRED',
  /** QT-11 c, QT-63 f: the regulation is not one of the company the account needs. */
  AccountUnlockRegulationInvalid: 'ACCOUNT_UNLOCK_REGULATION_INVALID',
  /** FIN-02 UC 4.10 3a (QT-43 a). */
  VoucherTypeCodeTaken: 'VOUCHER_TYPE_CODE_TAKEN',
  /** 4.10 3g. */
  VoucherTypeNameRequired: 'VOUCHER_TYPE_NAME_REQUIRED',
  /** 4.10 3c (QT-44). */
  VoucherTypeRetentionRequired: 'VOUCHER_TYPE_RETENTION_REQUIRED',
  /** 4.10 3h (QT-44). `mentions`: the type name, the retention it has. */
  VoucherTypeRetentionReduced: 'VOUCHER_TYPE_RETENTION_REDUCED',
  /** 4.10 3i (QT-44). `mentions`: the type name. */
  VoucherTypeRetentionTooShort: 'VOUCHER_TYPE_RETENTION_TOO_SHORT',
  /** 4.10 3d: the suggested numbering breaks a rule of 4.17. `mentions`: the `ENumberingIssue`. */
  VoucherTypeNumberingInvalid: 'VOUCHER_TYPE_NUMBERING_INVALID',
  /**
   * 4.10 3b (QT-45): a custom form with no regulation on vouchers; choose to save anyway.
   * `mentions`: how many other companies lack one, then the names the caller may view.
   */
  VoucherTypeRegulationMissing: 'VOUCHER_TYPE_REGULATION_MISSING',
  /** 4.10 3f, Ngừng dùng 1a, Xóa 2b (QT-76). */
  VoucherTypeSystem: 'VOUCHER_TYPE_SYSTEM',
  /** 4.10 Xóa 2a (QT-02). */
  VoucherTypeInUse: 'VOUCHER_TYPE_IN_USE',
  /** QT-93 h: the code of a used type, the custom form of Phiếu kế toán. */
  VoucherTypeFieldLocked: 'VOUCHER_TYPE_FIELD_LOCKED',
  /** QT-93 e: an earlier command changed the status already. `mentions`: the type, its status. */
  VoucherTypeStatusChanged: 'VOUCHER_TYPE_STATUS_CHANGED',
  /** 4.10 5a (QT-46 a). `mentions`: the company, the type. */
  VoucherAttachmentRuleTaken: 'VOUCHER_ATTACHMENT_RULE_TAKEN',
  /** QT-46 a: the shared rule of a type is never deleted, only a company's own. */
  VoucherAttachmentRuleShared: 'VOUCHER_ATTACHMENT_RULE_SHARED',
  /** 4.17 5a to 5f, 5h (QT-70, QT-71). `mentions`: the `ENumberingIssue`, for 5h the part. */
  NumberingRuleInvalid: 'NUMBERING_RULE_INVALID',
  /** 4.17 5g (QT-70 c). `mentions`: the type, the date. */
  NumberingEffectiveDateTaken: 'NUMBERING_EFFECTIVE_DATE_TAKEN',
  /** 4.17 2a (QT-73 a): the rule gave a number; Đổi từ ngày instead. */
  NumberingRuleLocked: 'NUMBERING_RULE_LOCKED',
  /** 4.17 Xóa 2a (QT-73 a). */
  NumberingRuleInUse: 'NUMBERING_RULE_IN_USE',
  /** Đổi từ ngày on a rule that gave no number yet: Thiết lập edits it. */
  NumberingRuleNotLocked: 'NUMBERING_RULE_NOT_LOCKED',
  /** Đổi từ ngày 3a (QT-73 c). `mentions`: the cycle, the date it must be for a yearly rule. */
  NumberingNotNextCycle: 'NUMBERING_NOT_NEXT_CYCLE',
  /** Đổi từ ngày 3b (QT-73 c). */
  NumberingEffectiveDatePast: 'NUMBERING_EFFECTIVE_DATE_PAST',
  /** Đổi từ ngày 3c (QT-74). `mentions`: the first number. */
  NumberingNumberIssued: 'NUMBERING_NUMBER_ISSUED',
  /** QT-73 e, QT-75: a start number or cycle the rule may not take. */
  NumberingValueFixed: 'NUMBERING_VALUE_FIXED',
  // FIN-02 sample transactions (UC 4.11). `mentions` are named on each code.
  /** 4a (QT-48, MSG-CHUNG-24). `mentions`: the code. */
  SampleEntryCodeTaken: 'SAMPLE_ENTRY_CODE_TAKEN',
  /** 4a1 (QT-48 a): a code of NV001 to NV103, kept for the entries Finny loads. `mentions`: it. */
  SampleEntryCodeReserved: 'SAMPLE_ENTRY_CODE_RESERVED',
  /** QT-93 h (issue #59): a new code for a seeded or a used entry. */
  SampleEntryCodeLocked: 'SAMPLE_ENTRY_CODE_LOCKED',
  /** 4b (QT-49). */
  SampleEntryNoLines: 'SAMPLE_ENTRY_NO_LINES',
  /** 4c (QT-49). */
  SampleEntryLineAccountMissing: 'SAMPLE_ENTRY_LINE_ACCOUNT_MISSING',
  /** 4d. */
  SampleEntryNameRequired: 'SAMPLE_ENTRY_NAME_REQUIRED',
  /** 4e. `mentions`: the line number used twice. */
  SampleEntryLineNoTaken: 'SAMPLE_ENTRY_LINE_NO_TAKEN',
  /** QT-04, QT-02 b (MSG-CHUNG-54): an account that is not shared and active. `mentions`: its code. */
  SampleEntryAccountNotAllowed: 'SAMPLE_ENTRY_ACCOUNT_NOT_ALLOWED',
  /**
   * QT-02 b: an inactive voucher type or an expense item not in use. `mentions`: which
   * (`voucherType` or `expenseItem`), its code.
   */
  SampleEntryCatalogNotActive: 'SAMPLE_ENTRY_CATALOG_NOT_ACTIVE',
  /** Xóa 2a (QT-48). */
  SampleEntrySeeded: 'SAMPLE_ENTRY_SEEDED',
  /** Xóa 2b (QT-02): an entry or a cash flow mapping uses it. */
  SampleEntryInUse: 'SAMPLE_ENTRY_IN_USE',
  /** QT-93 e: an earlier command changed the status already. `mentions`: the code, its status. */
  SampleEntryStatusChanged: 'SAMPLE_ENTRY_STATUS_CHANGED',
  /** Someone else saved it after the form read it. `mentions`: as `ExpenseItemChanged`. */
  SampleEntryChanged: 'SAMPLE_ENTRY_CHANGED',
  /** The caller saved it in another tab after the form read it. `mentions`: the code, when. */
  SampleEntryChangedByYou: 'SAMPLE_ENTRY_CHANGED_BY_YOU',
  /**
   * Someone else deleted it after the form read it (MSG-CHUNG-10). `mentions`: the code, who, their
   * role, when.
   */
  SampleEntryRemoved: 'SAMPLE_ENTRY_REMOVED',
  // FIN-02 default accounts (UC 4.12).
  /** 3a (QT-50 a). */
  DefaultAccountTaken: 'DEFAULT_ACCOUNT_TAKEN',
  /** 3b. `mentions`: the field (`lineRole`, `side`, `accountId`). */
  DefaultAccountFieldRequired: 'DEFAULT_ACCOUNT_FIELD_REQUIRED',
  /** QT-04, QT-02 b: an account the row may not take. `mentions`: its code. */
  DefaultAccountAccountNotAllowed: 'DEFAULT_ACCOUNT_ACCOUNT_NOT_ALLOWED',
  /** QT-02 b: an inactive voucher type. `mentions`: its code. */
  DefaultAccountVoucherTypeNotActive: 'DEFAULT_ACCOUNT_VOUCHER_TYPE_NOT_ACTIVE',
  /** FIN-01 mục 6 dòng 12: someone else stopped it, or used it again, first. */
  DefaultAccountStatusChanged: 'DEFAULT_ACCOUNT_STATUS_CHANGED',
  /**
   * UC 4.2 nhánh 1c: an active default account row uses the account. `mentions`: the account code,
   * then each row as "voucher type name|line role" the viewer may see, or how many there are.
   */
  AccountUsedByDefaultAccount: 'ACCOUNT_USED_BY_DEFAULT_ACCOUNT',
  // FIN-02 accounts of the report lines (UC 4.5).
  /** 5c. `mentions`: every empty required field, in the order of the form. */
  ReportLineAccountFieldRequired: 'REPORT_LINE_ACCOUNT_FIELD_REQUIRED',
  /** 5a (QT-25). */
  ReportLineAccountTaken: 'REPORT_LINE_ACCOUNT_TAKEN',
  /** 5b (QT-26). `mentions`: the account, then `BY_SUB_ACCOUNT_MENTION` when it takes that too. */
  ReportLineAccountMethodNotAllowed: 'REPORT_LINE_ACCOUNT_METHOD_NOT_ALLOWED',
  /** 5d: a contra account without a turnover method. */
  ReportLineAccountContraNotTurnover: 'REPORT_LINE_ACCOUNT_CONTRA_NOT_TURNOVER',
  /** 5e: an account that is not split by term. `mentions`: the account. */
  ReportLineAccountTermNotAllowed: 'REPORT_LINE_ACCOUNT_TERM_NOT_ALLOWED',
  /** 5e: "Tương đương tiền" on an account split without it. `mentions`: the account. */
  ReportLineAccountCashEquivalent: 'REPORT_LINE_ACCOUNT_CASH_EQUIVALENT',
  /**
   * QT-04, issue #69 dòng 17: a company's own account. `mentions`: the account, the company, the
   * field it is in (`accountId` or `contraAccountId`).
   */
  ReportLineAccountPrivate: 'REPORT_LINE_ACCOUNT_PRIVATE',
  /**
   * QT-02 b, issue #69 dòng 18: a stopped account chosen anew. `mentions`: the account, the field it
   * is in, as above.
   */
  ReportLineAccountInactive: 'REPORT_LINE_ACCOUNT_INACTIVE',
  /** Issue #69 dòng 19: a contra account on a line of B01. */
  ReportLineAccountContraOnB01: 'REPORT_LINE_ACCOUNT_CONTRA_ON_B01',
  /** Issue #69 dòng 20: the method of B03 on a line of B01 or B02. */
  ReportLineAccountCashFlowMethod: 'REPORT_LINE_ACCOUNT_CASH_FLOW_METHOD',
  /** QT-24 a, QT-91 e, QT-93 h: a total line, or any line of B03. */
  ReportLineLocked: 'REPORT_LINE_LOCKED',
  /** 6a (QT-24 c): a preloaded row is edited, not deleted. */
  ReportLineAccountSeeded: 'REPORT_LINE_ACCOUNT_SEEDED',
  /**
   * MSG-CHUNG-02: someone else saved the row after it was read. `mentions`: the account, the line,
   * then who, their role at the working company (empty when several or none), when (ISO date-time).
   */
  ReportLineAccountChanged: 'REPORT_LINE_ACCOUNT_CHANGED',
  /** MSG-CHUNG-03: the caller saved it themselves since. `mentions`: the account, the line, when. */
  ReportLineAccountChangedByYou: 'REPORT_LINE_ACCOUNT_CHANGED_BY_YOU',
  /** MSG-CHUNG-10: deleted since it was read. `mentions`: as `ReportLineAccountChanged`. */
  ReportLineAccountRemoved: 'REPORT_LINE_ACCOUNT_REMOVED',
  // FIN-02 mapping of cash lines to B03 (UC 4.19). A row is named by three mentions: its direction
  // (`ECashFlowDirection`), its contra account, its sample transaction (empty when it has none).
  /** 5a (QT-90 c). `mentions`: the row. */
  CashFlowMappingTaken: 'CASH_FLOW_MAPPING_TAKEN',
  /** 5b (QT-04). `mentions`: the account, the company. */
  CashFlowMappingAccountPrivate: 'CASH_FLOW_MAPPING_ACCOUNT_PRIVATE',
  /** 5c (QT-90 b). `mentions`: the line. */
  CashFlowMappingLineIsTotal: 'CASH_FLOW_MAPPING_LINE_IS_TOTAL',
  /** Issue #69 dòng 12: line 60 takes no row. `mentions`: the line. */
  CashFlowMappingLineNotMapped: 'CASH_FLOW_MAPPING_LINE_NOT_MAPPED',
  /** 5d (issue #70). `mentions`: the sample transaction, the account. */
  CashFlowMappingEntryMismatch: 'CASH_FLOW_MAPPING_ENTRY_MISMATCH',
  /** 5e. `mentions`: every empty required field, in the order of the form. */
  CashFlowMappingFieldRequired: 'CASH_FLOW_MAPPING_FIELD_REQUIRED',
  /** Issue #69 dòng 21: a stopped account chosen anew. `mentions`: the account. */
  CashFlowMappingAccountInactive: 'CASH_FLOW_MAPPING_ACCOUNT_INACTIVE',
  /** Issue #69 dòng 22: a stopped sample transaction chosen anew. `mentions`: its code. */
  CashFlowMappingEntryInactive: 'CASH_FLOW_MAPPING_ENTRY_INACTIVE',
  /** QT-90 e, QT-93 h: a preloaded row changes its line of B03 only. */
  CashFlowMappingLocked: 'CASH_FLOW_MAPPING_LOCKED',
  /** 7a (QT-90 e). */
  CashFlowMappingSeeded: 'CASH_FLOW_MAPPING_SEEDED',
  /** MSG-CHUNG-02. `mentions`: the row, then who, their role, when, as `ReportLineAccountChanged`. */
  CashFlowMappingChanged: 'CASH_FLOW_MAPPING_CHANGED',
  /** MSG-CHUNG-03. `mentions`: the row, when. */
  CashFlowMappingChangedByYou: 'CASH_FLOW_MAPPING_CHANGED_BY_YOU',
  /** MSG-CHUNG-10. `mentions`: as `CashFlowMappingChanged`. */
  CashFlowMappingRemoved: 'CASH_FLOW_MAPPING_REMOVED',
} as const;

export type EApiErrorCode = (typeof EApiErrorCode)[keyof typeof EApiErrorCode];

const API_ERROR_CODES: ReadonlySet<string> = new Set(Object.values(EApiErrorCode));

export const isApiErrorCode = (value: unknown): value is EApiErrorCode =>
  typeof value === 'string' && API_ERROR_CODES.has(value);

const STATUS_CODES: Readonly<Record<number, EApiErrorCode>> = {
  400: EApiErrorCode.BadRequest,
  401: EApiErrorCode.Unauthenticated,
  403: EApiErrorCode.Forbidden,
  404: EApiErrorCode.NotFound,
  409: EApiErrorCode.Conflict,
  429: EApiErrorCode.RateLimited,
  502: EApiErrorCode.UpstreamUnavailable,
  503: EApiErrorCode.UpstreamUnavailable,
  504: EApiErrorCode.UpstreamUnavailable,
};

/** The code of an error that names no business rule: what its HTTP status says. */
export const apiErrorCodeForStatus = (statusCode: number): EApiErrorCode =>
  STATUS_CODES[statusCode] ??
  (statusCode >= 500 ? EApiErrorCode.Internal : EApiErrorCode.BadRequest);
