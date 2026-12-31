import type { ECompanyRole, IRoleCellChange, IUpdateRoleInput } from '@finny/shared';

export interface IAssignRolesVariables {
  userId: string;
  companyId: string;
  roles: ECompanyRole[];
  /** The roles held at the company as the dialog opened on them. */
  expectedRoles: ECompanyRole[];
  /** The caller answered "Vẫn gán" to the dual-role question (3d, 3g). */
  isDualRoleConfirmed?: boolean;
}

export interface IRemoveRoleVariables {
  userId: string;
  companyId: string;
  role: ECompanyRole;
  /** As of `IAssignRolesVariables`: `role` is one of them. */
  expectedRoles: ECompanyRole[];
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

/** Why a click on a cell changes nothing, a key of `matrix.refusal` (UC 4.11, 4a and 4f). */
export type TCellRefusal = 'viewRequired' | 'ownRole';

/** `module.action`: one cell of the matrix. */
export type TCellKey = string;

/** The cells switched since the matrix was read, by key. */
export type TCellChanges = ReadonlyMap<TCellKey, IRoleCellChange>;
