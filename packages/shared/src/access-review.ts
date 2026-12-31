import { ESessionDevice } from './profile';
import { ECompanyRole } from './permission';

/** The notes of "Rà soát quyền" that mark a row for attention (FIN-01 UC 4.12, step 3). */
export const EAttentionNote = {
  /** An account not locked holds a role and is linked to no employee record (QT-02 c). */
  NoEmployeeRecord: 'NO_EMPLOYEE_RECORD',
  /** Dual roles allowed with no evidence file, or the newest one older than 12 months (QT-36c). */
  DualRoleNotReviewed: 'DUAL_ROLE_NOT_REVIEWED',
  /** Active, and no successful login (or creation) for more than 90 days (QT-46.6). */
  Inactive90Days: 'INACTIVE_90_DAYS',
  /** A pair held under the dual-role mark (QT-36, QT-45.1 d). */
  DualRole: 'DUAL_ROLE',
  /** A locked account still holds roles (QT-10). */
  LockedWithRoles: 'LOCKED_WITH_ROLES',
  /** Resigned everywhere, the account is locked, the roles remain (QT-43.4). */
  ResignedWithRoles: 'RESIGNED_WITH_ROLES',
  /** Resigned everywhere and the account is still open (QT-43.4). */
  ResignedAccountOpen: 'RESIGNED_ACCOUNT_OPEN',
  /** An employee record without a citizen id (QT-21). */
  MissingCitizenId: 'MISSING_CITIZEN_ID',
  /** A cash source in use whose custodian is no longer eligible (QT-37.3 e). */
  CustodianIneligible: 'CUSTODIAN_INELIGIBLE',
} as const;

export type EAttentionNote = (typeof EAttentionNote)[keyof typeof EAttentionNote];

export const EReviewAccountStatus = {
  Active: 'ACTIVE',
  Locked: 'LOCKED',
} as const;

export type EReviewAccountStatus = (typeof EReviewAccountStatus)[keyof typeof EReviewAccountStatus];

/**
 * One row of the review: an assignment of a role, or a row of its own about a company or an
 * employee record, which has no role and no assigner.
 */
export interface IAccessReviewRow {
  key: string;
  userId: string | null;
  userName: string | null;
  accountStatus: EReviewAccountStatus | null;
  companyId: string;
  companyName: string;
  role: ECompanyRole | null;
  roleName: string | null;
  /** For a row about an employee record: its code and name. */
  employeeLabel: string | null;
  /** The cash sources a row is about, code and name: an accountant keeping cash, or its own row. */
  cashSourceLabel: string | null;
  assignedByName: string | null;
  assignedAt: string | null;
  notes: EAttentionNote[];
  /**
   * Said beside `INACTIVE_90_DAYS`: no role held has a cell of the matrix, as the cashier's
   * (QT-46.6 d). Not a note of its own: a frontend from before refuses a note it does not know.
   */
  isRoleWithoutScreen: boolean;
}

export interface IAccessReviewQuery {
  /** Part of a name, accents and case ignored, or part of an email. */
  q?: string;
  companyId?: string;
  role?: ECompanyRole;
  accountStatus?: EReviewAccountStatus;
  onlyAttention?: boolean;
  page?: number;
  limit?: number;
}

/** "In" (UC 4.12, step 5): every row the search and the filters keep, read at one moment. */
export interface IAccessReviewPrintout {
  printedAt: string;
  rows: IAccessReviewRow[];
}

export interface IAccessReviewFilters {
  companies: { id: string; name: string }[];
  roles: { role: ECompanyRole; name: string }[];
}

export const ESessionState = {
  Open: 'OPEN',
  Expired: 'EXPIRED',
  Ended: 'ENDED',
} as const;

export type ESessionState = (typeof ESessionState)[keyof typeof ESessionState];

/** One row of the "Phiên đăng nhập" tab (UC 4.12, Bảng 3.8). */
export interface IReviewSession {
  id: string;
  userId: string;
  userName: string;
  device: ESessionDevice;
  browser: string | null;
  ip: string | null;
  /** Null: the session has not chosen a working company ("Chưa chọn"). */
  workingCompanyName: string | null;
  startedAt: string;
  lastActivityAt: string;
  /** The latest it can last, however active it stays (QT-07). */
  endsBy: string;
  state: ESessionState;
  isCurrent: boolean;
  canEnd: boolean;
}

export interface ISessionReviewQuery {
  /** Only the sessions of this user. Someone the viewer does not review gives an empty list. */
  userId?: string;
  state?: ESessionState;
  page?: number;
  limit?: number;
}

/** Someone the sessions can be filtered by. The email tells two people of one name apart. */
export interface ISessionReviewUser {
  id: string;
  name: string;
  email: string;
}

/** What the filters of the "Phiên đăng nhập" tab offer: everyone whose sessions the viewer sees. */
export interface ISessionReviewFilters {
  users: ISessionReviewUser[];
}

export const ELoginAttemptResult = {
  Success: 'SUCCESS',
  Failed: 'FAILED',
} as const;

export type ELoginAttemptResult = (typeof ELoginAttemptResult)[keyof typeof ELoginAttemptResult];

/** How the person signed in (QT-06 a). Nothing records `Lark` yet: that login is FIN-04's. */
export const ELoginMethod = {
  Password: 'PASSWORD',
  Lark: 'LARK',
} as const;

export type ELoginMethod = (typeof ELoginMethod)[keyof typeof ELoginMethod];

/** One row of the "Lượt đăng nhập" tab (UC 4.12, QT-06). Read only. */
export interface IReviewLoginAttempt {
  id: string;
  attemptedAt: string;
  /** As typed, or "không hợp lệ" for an input that is not an email (QT-06). */
  emailInput: string | null;
  userName: string | null;
  method: ELoginMethod;
  result: ELoginAttemptResult;
  failureReason: string | null;
  ip: string;
}

export interface ILoginAttemptReviewQuery {
  from?: string;
  to?: string;
  email?: string;
  method?: ELoginMethod;
  result?: ELoginAttemptResult;
  page?: number;
  limit?: number;
}

/** What "Kết thúc tất cả phiên" ended (K1d). */
export interface ISessionsEnded {
  endedCount: number;
}
