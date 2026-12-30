import type { ECompanyRole, IRoleCellChange, IUpdateRoleInput } from '@finny/shared';

export interface IAssignRolesVariables {
  userId: string;
  companyId: string;
  roles: ECompanyRole[];
  /** The caller answered "Vẫn gán" to the dual-role question (3d, 3g). */
  isDualRoleConfirmed?: boolean;
}

export interface IRemoveRoleVariables {
  userId: string;
  companyId: string;
  role: ECompanyRole;
  /** The caller answered "Vẫn gỡ" to the question about a department head (G2d). */
  isDepartmentHeadConfirmed?: boolean;
}

export interface IUpdateRoleVariables {
  role: ECompanyRole;
  input: IUpdateRoleInput;
}

/** A sentence shown above the account after a change of its roles. */
export interface IRoleNotice {
  tone: 'success' | 'destructive';
  text: string;
}

/** `module.action`: one cell of the matrix. */
export type TCellKey = string;

/** The cells switched since the matrix was read, by key. */
export type TCellChanges = ReadonlyMap<TCellKey, IRoleCellChange>;
