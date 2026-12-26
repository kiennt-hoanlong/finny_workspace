import type { IWorkingCompany } from './auth';
import type { IPayrollAccount } from './employee';
import type { EPayrollRequestKind } from './payroll-account-request';
import type { ECompanyRole } from './permission';

export const PHONE_MAX_LENGTH = 30;

/** FIN-01 Bảng 4.4: digits and spaces only. */
export const PHONE_PATTERN = /^[\d ]*$/;

/** What kind of device a session was opened from, read from the browser's own description. */
export const ESessionDevice = {
  Phone: 'PHONE',
  Tablet: 'TABLET',
  Computer: 'COMPUTER',
} as const;

export type ESessionDevice = (typeof ESessionDevice)[keyof typeof ESessionDevice];

export interface IProfileEmployment {
  companyId: string;
  companyName: string;
  departmentName: string;
  jobTitle: string | null;
  /** Names of the departments of that company the user heads. */
  headOf: string[];
  /** `YYYY-MM-DD`. */
  resignationDate: string | null;
}

export interface IProfileRole {
  companyId: string;
  companyName: string;
  role: ECompanyRole;
  roleName: string;
}

/** A cash source in use the user keeps (FIN-02 QT-80): "TM-HL Quỹ tiền mặt Hoàn Long". */
export interface IProfileCashSource {
  companyId: string;
  companyName: string;
  label: string;
}

export interface IProfileSession {
  id: string;
  device: ESessionDevice;
  browser: string | null;
  ip: string | null;
  startedAt: string;
  /** The session ends at this moment at the latest, however active it stays. */
  endsBy: string;
  isCurrent: boolean;
}

/** The user's own request that waits, as "Hồ sơ của tôi" shows it (H1a, H1b). */
export interface IProfilePendingRequest {
  id: string;
  kind: EPayrollRequestKind;
  submittedAt: string;
  /** The caller sent it (QT-44.6 c): "Rút đề nghị" shows. */
  canWithdraw: boolean;
}

/** The latest request of the record, when it was rejected (H1a, H1b). */
export interface IProfileRejectedRequest {
  submittedAt: string;
  reason: string;
}

/**
 * The user's own record at one company (QT-21 j, QT-44.2 e): the personal numbers masked, no
 * "Hiện". The payroll account changes through a request the user sends here (QT-44.2 a).
 */
export interface IProfilePersonalData {
  employeeId: string;
  employeeCode: string;
  companyId: string;
  companyName: string;
  /** `false`: nothing is sent or withdrawn for this record (QT-16.2 a). */
  isCompanyActive: boolean;
  payrollAccount: IPayrollAccount | null;
  citizenId: string | null;
  personalTaxCode: string | null;
  socialInsuranceNo: string | null;
  /** The request of this record that waits, if one does. */
  pendingRequest: IProfilePendingRequest | null;
  /** Set only while the latest request of the record is a rejected one. */
  lastRejectedRequest: IProfileRejectedRequest | null;
  /** The buttons "Đề nghị nhập", "Đề nghị đổi", "Đề nghị bỏ": an active company, nothing waiting. */
  canSubmitPayrollRequest: boolean;
}

/**
 * `GET /me/approver-status` (UC 4.2 "Mô tả ngắn"): whether the account menu shows "Đề nghị chờ tôi
 * duyệt". Only for someone who may be asked to decide a request: a holder of the chief accountant
 * or the director role at a company, or the head of a department marked "Là Bộ phận Nhân sự" who
 * holds a role somewhere.
 */
export interface IApproverStatus {
  showsPendingApprovals: boolean;
}

/** The answer of `GET /me/profile` and `PATCH /me/profile`. */
export interface IMyProfile {
  email: string;
  name: string;
  phone: string | null;
  /** `null` also when the stored one is no longer a company the user may choose. */
  defaultCompanyId: string | null;
  /** The companies the default one is chosen from: active, and the user holds a role there. */
  selectableCompanies: IWorkingCompany[];
  /** The successful login before the one in use; `null` when there is none. */
  previousLoginAt: string | null;
  employments: IProfileEmployment[];
  personalData: IProfilePersonalData[];
  roles: IProfileRole[];
  /** Hồ sơ của tôi: "Người giữ quỹ của", sources in use only (a waiting one is not shown). */
  custodianOf: IProfileCashSource[];
  sessions: IProfileSession[];
}

export interface IUpdateMyProfileInput {
  phone: string | null;
  defaultCompanyId: string | null;
}

/** The body of `POST /auth/change-password`. */
export interface IChangePasswordInput {
  currentPassword: string;
  newPassword: string;
}
