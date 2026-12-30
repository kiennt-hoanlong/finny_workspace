import {
  EApiErrorCode,
  ECompanyRole,
  ERoleOptionBlock,
  findRoleConflict,
  IRoleConflict,
  IRoleConflictCheck,
  isRoleRefusal,
} from '@finny/shared';
import { WORKING_RECORD_ROLES } from '../employees/employee.rules';

const { Cashier, Ceo } = ECompanyRole;

/** What one save of the "Gán vai trò" dialog is checked against (FIN-01 UC 4.9, step 3). */
export interface IAssignmentCheck extends IRoleConflictCheck {
  actorId: string;
  subjectId: string;
  isDualRoleConfirmed: boolean;
}

export type TAssignmentOutcome =
  { isAllowed: true } | { isAllowed: false; code: EApiErrorCode; mentions: ECompanyRole[] };

const ALLOWED: TAssignmentOutcome = { isAllowed: true };

const refuse = (code: EApiErrorCode, mentions: ECompanyRole[] = []): TAssignmentOutcome => ({
  isAllowed: false,
  code,
  mentions,
});

/**
 * Whether one save of the dialog may go through (3a to 3h). One role failing refuses them all
 * (QT-46.1 d). The resignation of 3i and the state of the account and the company are read from
 * the database by the caller.
 */
export const checkAssignment = (check: IAssignmentCheck): TAssignmentOutcome => {
  if (check.subjectId === check.actorId) {
    return refuse(EApiErrorCode.RoleSelfAssignment);
  }
  if (check.requested.includes(Ceo)) {
    return refuse(EApiErrorCode.CeoRoleNotAssignable);
  }
  const heldHere = check.held.filter(({ companyId }) => companyId === check.companyId);
  const already = check.requested.find((role) => heldHere.some((held) => held.role === role));
  if (already) {
    return refuse(EApiErrorCode.RoleAlreadyAssigned, [already]);
  }
  const conflict = findRoleConflict(check);
  if (conflict && (isRoleRefusal(conflict) || !check.isDualRoleConfirmed)) {
    return refuse(conflict.code, conflict.roles);
  }
  return ALLOWED;
};

/** The roles of a save that need a working employee record (3j, QT-45.1 e). */
export const listWorkingRecordRoles = (roles: readonly ECompanyRole[]): ECompanyRole[] =>
  WORKING_RECORD_ROLES.filter((role) => roles.includes(role));

export interface IAssignableRole {
  role: ECompanyRole;
  block: ERoleOptionBlock | null;
  conflict: IRoleConflict | null;
}

interface IRoleOptionsCheck extends Omit<IRoleConflictCheck, 'requested'> {
  /** The account is linked to a working employee record, at any company of the group. */
  hasWorkingRecord: boolean;
}

const isBarredAlways = ({ code, roles }: IRoleConflict): boolean =>
  code === EApiErrorCode.AdministratorExtraRoleForbidden ||
  (code === EApiErrorCode.RolePairForbidden && !roles.includes(Cashier));

/**
 * The nine roles of the dialog with the reason a role is greyed out (3a, 3b, 3h, 3j). A pair barred
 * only for lack of the dual-role mark (3c, 3g), or to confirm (3d, 3g), is not greyed: the dialog
 * says its `conflict` when the role is chosen.
 */
export const listRoleOptions = ({
  hasWorkingRecord,
  ...check
}: IRoleOptionsCheck): IAssignableRole[] =>
  Object.values(ECompanyRole).map((role) => {
    const grey = (block: ERoleOptionBlock): IAssignableRole => ({ role, block, conflict: null });
    if (role === Ceo) {
      return grey(ERoleOptionBlock.Ceo);
    }
    if (check.held.some((held) => held.companyId === check.companyId && held.role === role)) {
      return grey(ERoleOptionBlock.Assigned);
    }
    const conflict = findRoleConflict({ ...check, requested: [role] });
    if (conflict && isBarredAlways(conflict)) {
      return grey(ERoleOptionBlock.ForbiddenPair);
    }
    if (!hasWorkingRecord && listWorkingRecordRoles([role]).length > 0) {
      return grey(ERoleOptionBlock.EmployeeNotLinked);
    }
    return { role, block: null, conflict };
  });
