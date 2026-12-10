export const ENotificationKind = {
  TemporaryPassword: 'TEMP_PASSWORD',
  TemporaryLock: 'TEMP_LOCK',
  TemporaryPasswordReissued: 'CONTROL_TEMP_PASSWORD_REISSUED',
  PasswordChanged: 'PASSWORD_CHANGED',
  AccountCreated: 'CONTROL_ACCOUNT_CREATED',
  EmailChangedControl: 'CONTROL_EMAIL_CHANGED',
  AccountLockedControl: 'CONTROL_ACCOUNT_LOCKED',
  AccountUnlockedControl: 'CONTROL_ACCOUNT_UNLOCKED',
  EmergencyLockControl: 'CONTROL_EMERGENCY_LOCK',
  TemporaryLockRemovedControl: 'CONTROL_TEMP_LOCK_REMOVED',
  NameChangedControl: 'CONTROL_NAME_CHANGED',
  EmailChanged: 'EMAIL_CHANGED',
  AccountLocked: 'ACCOUNT_LOCKED',
  RoleAssignedControl: 'CONTROL_ROLE_ASSIGNED',
  DualRolesAllowedControl: 'CONTROL_DUAL_ROLES_ALLOWED',
  CompanyOfficersChangedControl: 'CONTROL_COMPANY_OFFICERS_CHANGED',
  CompanyDeactivatedControl: 'CONTROL_COMPANY_DEACTIVATED',
  CompanyReactivatedControl: 'CONTROL_COMPANY_REACTIVATED',
  DepartmentHeadSetControl: 'CONTROL_DEPARTMENT_HEAD_SET',
  DepartmentHeadRemovedControl: 'CONTROL_DEPARTMENT_HEAD_REMOVED',
  RoleRemovedControl: 'CONTROL_ROLE_REMOVED',
  RoleCellsSwitchedOnControl: 'CONTROL_ROLE_CELLS_SWITCHED_ON',
  RoleRenamedControl: 'CONTROL_ROLE_RENAMED',
  SessionEndedControl: 'CONTROL_SESSION_ENDED',
} as const;

export type TNotificationKind = (typeof ENotificationKind)[keyof typeof ENotificationKind];

export interface ITemporaryLockNotice {
  email: string;
  ip: string;
  maxAttempts: number;
  lockedAt: string;
  lockedUntil: string;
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

/** What a stored notice of each kind carries. A temporary password is never among it. */
export interface INotificationPayloads {
  [ENotificationKind.TemporaryPassword]: { note: string };
  [ENotificationKind.TemporaryLock]: ITemporaryLockNotice;
  [ENotificationKind.TemporaryPasswordReissued]: IAccountChangeNotice;
  [ENotificationKind.PasswordChanged]: IPasswordChangedNotice;
  [ENotificationKind.AccountCreated]: IAccountCreatedNotice;
  [ENotificationKind.EmailChangedControl]: IEmailChangedControlNotice;
  [ENotificationKind.AccountLockedControl]: IAccountChangeNotice;
  [ENotificationKind.AccountUnlockedControl]: IAccountChangeNotice;
  [ENotificationKind.EmergencyLockControl]: IEmergencyLockNotice;
  [ENotificationKind.TemporaryLockRemovedControl]: IAccountChangeNotice;
  [ENotificationKind.NameChangedControl]: INameChangedNotice;
  [ENotificationKind.EmailChanged]: IEmailChangedNotice;
  [ENotificationKind.AccountLocked]: IAccountLockedNotice;
  [ENotificationKind.RoleAssignedControl]: IRoleAssignedNotice;
  [ENotificationKind.DualRolesAllowedControl]: ICompanyNotice;
  [ENotificationKind.CompanyOfficersChangedControl]: ICompanyOfficersNotice;
  [ENotificationKind.CompanyDeactivatedControl]: ICompanyNotice;
  [ENotificationKind.CompanyReactivatedControl]: ICompanyNotice;
  [ENotificationKind.DepartmentHeadSetControl]: IDepartmentHeadSetNotice;
  [ENotificationKind.DepartmentHeadRemovedControl]: IDepartmentHeadRemovedNotice;
  [ENotificationKind.RoleRemovedControl]: IRoleAssignedNotice;
  [ENotificationKind.RoleCellsSwitchedOnControl]: IRoleCellsNotice;
  [ENotificationKind.RoleRenamedControl]: IRoleRenamedNotice;
  [ENotificationKind.SessionEndedControl]: IAccountChangeNotice;
}
