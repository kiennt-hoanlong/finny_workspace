import type { IWorkingCompany } from './auth';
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
  roles: IProfileRole[];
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
