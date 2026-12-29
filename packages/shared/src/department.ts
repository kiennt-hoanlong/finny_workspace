/**
 * FIN-01 UC 4.7: the department tree of the working company. Writes need a cell of the FIN-01-HR
 * row there, and are refused to anyone holding the administrator role at any company (QT-31.6).
 */
import { CASH_SOURCE_CODE_PATTERN } from './cash-source';

import type { ICodedRef } from './partner';

export const EDepartmentStatus = {
  Active: 'ACTIVE',
  /** Kept for old records, not offered on new ones, not even as a parent (QT-20 d). */
  Inactive: 'INACTIVE',
} as const;

export type EDepartmentStatus = (typeof EDepartmentStatus)[keyof typeof EDepartmentStatus];

// FIN-01 Bảng 4.7.
export const DEPARTMENT_CODE_MAX_LENGTH = 30;
/** A new code; an older one with other characters stays, for a code never changes. */
export const DEPARTMENT_CODE_PATTERN = CASH_SOURCE_CODE_PATTERN;
export const DEPARTMENT_NAME_MAX_LENGTH = 200;
/** The search of the tree: no field it looks in is longer than a name. */
export const DEPARTMENT_SEARCH_MAX_LENGTH = DEPARTMENT_NAME_MAX_LENGTH;

/** The head is chosen by employee record; the department stores the account linked to it. */
export interface IDepartmentHead {
  employeeId: string;
  name: string;
}

/**
 * What the caller may do on this department now: the cell of the FIN-01-HR row at the working
 * company (Update for `canEdit`, Delete for the rest), no administrator role anywhere (QT-31.6),
 * and an active working company (QT-16.2). Computed by the backend.
 */
export interface IDepartmentActions {
  canEdit: boolean;
  /** And the department is active. 5a and 5c are answered when the action is sent. */
  canDeactivate: boolean;
  /** And the department is inactive. An inactive parent (5b) is answered when the action is sent. */
  canReactivate: boolean;
  /** A department in use (6a) is answered when the action is sent. */
  canDelete: boolean;
}

/** The answer of every write on a department but the delete. */
export interface IDepartment {
  id: string;
  code: string;
  name: string;
  parentId: string | null;
  head: IDepartmentHead | null;
  status: EDepartmentStatus;
  /**
   * "Là Bộ phận Nhân sự" (QT-17 h): the head of this department confirms payroll account requests
   * (QT-44.5). At most one department a company carries the mark.
   */
  isHrDepartment: boolean;
  /** Sent back with an edit: a save is refused when someone else saved in between. */
  updatedAt: string;
}

/** The answer of "Lưu" in the add and edit dialogs. */
export interface IDepartmentSaved extends IDepartment {
  /**
   * Note 3e: this save set a head without the Manager role, and the administrators of the company
   * were told (Bảng 3.3c).
   */
  isHeadWithoutRoleReported?: boolean | undefined;
}

/** One row of the tree, listed depth first, siblings in the order of their codes. */
export interface IDepartmentTreeRow extends IDepartment {
  /** 0 for a department without a parent. */
  depth: number;
  /** Employee records still working there (UC 4.7 step 1). */
  activeEmployeeCount: number;
  actions: IDepartmentActions;
}

/** The answer of `GET /departments`: the whole tree of the working company. */
export interface IDepartmentTree {
  rows: IDepartmentTreeRow[];
  canCreate: boolean;
}

/** Who is still in a department that is to stop (UC 4.7, 5c; QT-20 e), in the order shown. */
export const EDepartmentStaffIssue = {
  /** Records still working there; a leaver's does not count. */
  ActiveEmployees: 'ACTIVE_EMPLOYEES',
  Head: 'HEAD',
} as const;

export type EDepartmentStaffIssue =
  (typeof EDepartmentStaffIssue)[keyof typeof EDepartmentStaffIssue];

/** One of the `details` of `DEPARTMENT_HAS_STAFF`: each is a sentence of its own. */
export type TDepartmentStaffIssue =
  | { code: typeof EDepartmentStaffIssue.ActiveEmployees; count: number }
  | { code: typeof EDepartmentStaffIssue.Head };

/** Body of `POST /departments`. The company is always the working company (QT-17 a). */
export interface ICreateDepartmentInput {
  code: string;
  name: string;
  parentId: string | null;
  headEmployeeId: string | null;
  /** Left out: not marked. A second marked department of the company is refused (3f). */
  isHrDepartment?: boolean;
}

/**
 * Body of `PATCH /departments/:id`. The code and the company never change. Only a field whose value
 * changed is checked (UC 4.7 step 4, QT-17 f).
 */
export interface IUpdateDepartmentInput {
  name: string;
  parentId: string | null;
  headEmployeeId: string | null;
  /** Left out: the mark stays as it is. */
  isHrDepartment?: boolean;
  /** `updatedAt` of the row the form was opened with. */
  updatedAt: string;
}

/** A person who may head a department (QT-17 d, g). */
export interface IDepartmentHeadOption {
  employeeId: string;
  employeeCode: string;
  name: string;
  /** `false`: the form shows note 3e. Saving is still allowed (QT-26.1 c). */
  isManager: boolean;
}

/**
 * `GET /departments/form-options` (Add) and `GET /departments/:id/form-options` (Edit): what the
 * dialog chooses from.
 */
export interface IDepartmentFormOptions {
  /** Active departments; for an edit, without this one and those below it. */
  parents: ICodedRef[];
  /**
   * Working employee records of the working company, linked to an account that is not locked,
   * without the caller. For an edit, the current head is always in.
   */
  heads: IDepartmentHeadOption[];
}
