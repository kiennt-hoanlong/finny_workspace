import type { IWorkingCompany } from './auth';
import type { ILarkLink } from './lark-link';
import type { ECompanyRole } from './permission';
import type { IProfileRole } from './profile';

export const USER_NAME_MAX_LENGTH = 200;
export const USER_LIST_PAGE_SIZE = 50;

/** FIN-01 Bảng 3.7. A temporary lock is not stored on the account: it is read from the counters. */
export const EUserAccountStatus = {
  Active: 'ACTIVE',
  TempLocked: 'TEMP_LOCKED',
  Locked: 'LOCKED',
} as const;

export type EUserAccountStatus = (typeof EUserAccountStatus)[keyof typeof EUserAccountStatus];

export interface IUserRoleLabel {
  role: ECompanyRole;
  roleName: string;
}

/** One row of `GET /users`. Department and roles are those at the caller's working company. */
export interface IUserListItem {
  id: string;
  name: string;
  email: string;
  departmentName: string | null;
  roles: IUserRoleLabel[];
  lastLoginAt: string | null;
  /**
   * When the temporary password still waiting to be used stops working, past or not; `null` when
   * none is waiting. A locked account has none: an unlock sends a new one.
   */
  temporaryPasswordUntil: string | null;
  status: EUserAccountStatus;
}

/** Query of `GET /users`. `q` matches the name (ignoring accents and case) or the email. */
export interface IUserListQuery {
  page?: number;
  limit?: number;
  q?: string;
  departmentId?: string;
  role?: ECompanyRole;
  status?: EUserAccountStatus;
}

/** `GET /users/filters`: what the list can be filtered by at the working company. */
export interface IUserListFilters {
  departments: { id: string; name: string }[];
  roles: IUserRoleLabel[];
}

/** Why a manual lock is refused (FIN-01 QT-11): the user is the last one of a kind somewhere. */
export const ELastHolderKind = {
  Administrator: 'ADMINISTRATOR',
  Ceo: 'CEO',
} as const;

export type ELastHolderKind = (typeof ELastHolderKind)[keyof typeof ELastHolderKind];

export interface ILastHolder {
  kind: ELastHolderKind;
  companyNames: string[];
}

/** What the caller may do on this account now, given their permissions and the account's state. */
export interface IUserActions {
  canEdit: boolean;
  /** `false` with `canEdit`: the email is read-only (UC 4.4, 3e). */
  canChangeEmail: boolean;
  canReissuePassword: boolean;
  canLock: boolean;
  canUnlock: boolean;
  /**
   * The caller would have "Mở khóa", but a CEO locked the account in an emergency: a signed
   * document is the only way to open it again (UC 4.5, M1b). Never `true` with `canUnlock`.
   */
  isUnlockByDocumentOnly: boolean;
  canRemoveTempLock: boolean;
  canEmergencyLock: boolean;
  /** "Kết thúc tất cả phiên" (FIN-01 UC 4.12, K1d): someone else of the working company. */
  canEndSessions: boolean;
  /**
   * "Gỡ liên kết Lark" (FIN-01 UC 4.5): the account has a Lark link, is not the caller's own, and
   * the caller administers it with Delete of FIN-04.
   */
  canRemoveLarkLink: boolean;
}

export interface IUserTemporaryLock {
  ip: string;
  /** When the wrong password that started the lock was typed. */
  lockedAt: string;
  lockedUntil: string;
  /** How many wrong passwords in a row started the lock (FIN-01 QT-05 b). */
  failedAttempts: number;
}

export interface IUserResignation {
  employeeCode: string;
  companyName: string;
  /** `YYYY-MM-DD`. */
  resignationDate: string;
}

/** The answer of `GET /users/:id` and `PATCH /users/:id`. */
export interface IUserDetail {
  id: string;
  email: string;
  name: string;
  phone: string | null;
  defaultCompanyId: string | null;
  /** Active companies the user holds a role at: what a default company is chosen from. */
  selectableCompanies: IWorkingCompany[];
  status: EUserAccountStatus;
  lockedAt: string | null;
  lastLoginAt: string | null;
  /** Of the employee record at the caller's working company; `null` without one there. */
  departmentName: string | null;
  jobTitle: string | null;
  /** The (email, IP) pairs locked right now, the one ending first on top. */
  temporaryLocks: IUserTemporaryLock[];
  /** Employee records that have ended. An unlock is refused while every record has (M1a). */
  resignations: IUserResignation[];
  /** FIN-01 QT-43.4: has employee records and every one of them has ended. */
  hasResigned: boolean;
  /** Sent back with an edit: a save is refused when someone else saved in between. */
  updatedAt: string;
  isSelf: boolean;
  openSessionCount: number;
  roles: IProfileRole[];
  /** "Tài khoản Lark đang liên kết"; `null`: not linked. */
  larkLink: ILarkLink | null;
  actions: IUserActions;
  /**
   * Holds "Xem báo cáo" somewhere and has no employee record at any company, so no resignation
   * will ever take the role away: the lock dialog reminds to remove it (UC 4.5 step 3, QT-02 e).
   */
  isReportViewerWithoutEmployee: boolean;
  /** Not empty: a manual lock is refused, for these reasons (UC 4.5, 2a and 2b). */
  lockBlockers: ILastHolder[];
  /** Companies left without an active administrator if this account is locked (emergency lock). */
  lastAdministratorOf: string[];
}

export interface ICreateUserInput {
  email: string;
  name: string;
  phone: string | null;
}

export interface IUpdateUserInput {
  email: string;
  name: string;
  phone: string | null;
  defaultCompanyId: string | null;
  /** `updatedAt` of the detail the form was opened with. */
  updatedAt: string;
}

/** A temporary password was issued. It is never part of an answer: it only goes by email. */
export interface ITemporaryPasswordIssue {
  email: string;
  validUntil: string;
  /**
   * `false`: the mail server refused. Nothing sends it again (FIN-04 QT-41): an administrator
   * issues a new temporary password.
   */
  isMailed: boolean;
}

/** The answer of `POST /users`. */
export interface ICreatedUser extends ITemporaryPasswordIssue {
  id: string;
  name: string;
}

export const EUserStandingKind = {
  ChiefAccountant: 'CHIEF_ACCOUNTANT',
  LegalRepresentative: 'LEGAL_REPRESENTATIVE',
  DepartmentHead: 'DEPARTMENT_HEAD',
  /** FIN-02 QT-80: keeps the cash of a source in use (UC 4.5 bước 5a). */
  Custodian: 'CUSTODIAN',
} as const;

export type EUserStandingKind = (typeof EUserStandingKind)[keyof typeof EUserStandingKind];

/** A record that still names a locked user (UC 4.5, 5a). */
export interface IUserStanding {
  kind: EUserStandingKind;
  companyId: string;
  companyName: string;
  departmentId: string | null;
  departmentName: string | null;
  /** For a custodian: the source and its code and name, "TM-HL Quỹ tiền mặt Hoàn Long". */
  cashSourceId: string | null;
  cashSourceLabel: string | null;
}

/** The answer of `POST /users/:id/lock` and `POST /users/:id/emergency-lock`. */
export interface IUserLockResult {
  endedSessionCount: number;
  standings: IUserStanding[];
}
