import {
  DEPARTMENT_CODE_PATTERN,
  EApiErrorCode,
  EAuditModule,
  EDepartmentStaffIssue,
  EDepartmentStatus,
  EPermissionAction,
  hasPermission,
  IApiFieldError,
  IDepartmentActions,
  TDepartmentStaffIssue,
} from '@finny/shared';
import { EmployeeStatus } from '@prisma/client';
import { fieldError } from '../../common/exceptions/fields-rejected';

/**
 * UC 4.7, 3a: the code and the name are required; `isChecked` tells which to look at. A new code
 * holds letters without marks, digits and - _ . only.
 */
export const checkDepartmentFields = (
  { code, name }: { code?: string | null; name: string | null | undefined },
  isChecked: (key: 'code' | 'name') => boolean,
): IApiFieldError[] => {
  const errors: IApiFieldError[] = [];
  if (isChecked('code')) {
    if (!code?.trim()) {
      errors.push(fieldError('code', EApiErrorCode.FieldRequired));
    } else if (!DEPARTMENT_CODE_PATTERN.test(code)) {
      errors.push(fieldError('code', EApiErrorCode.DepartmentCodeInvalid));
    }
  }
  if (isChecked('name') && !name?.trim()) {
    errors.push(fieldError('name', EApiErrorCode.FieldRequired));
  }
  return errors;
};

/**
 * UC 4.7, step 4: of an inactive department only the mark "Là Bộ phận Nhân sự" changes; every other
 * field that did is refused.
 */
export const checkInactiveLocks = (
  status: EDepartmentStatus,
  changed: { name: boolean; parentId: boolean; head: boolean },
): IApiFieldError[] =>
  status === EDepartmentStatus.Active
    ? []
    : [
        ...(changed.name ? ['name'] : []),
        ...(changed.parentId ? ['parentId'] : []),
        ...(changed.head ? ['headEmployeeId'] : []),
      ].map((field) => fieldError(field, EApiErrorCode.DepartmentInactiveFieldLocked));

/** The employee record chosen as head, read at the working company. */
export interface IHeadCandidate {
  status: EmployeeStatus;
  userId: string | null;
  userName: string | null;
  /** The linked account is active (QT-10 b). */
  isUserActive: boolean;
  /** The last working day of the record, as `YYYY-MM-DD`. */
  resignationDate: string | null;
  /** How the company of the record is named in a sentence. */
  companyName: string;
}

/**
 * UC 4.7, 3d, QT-17 d, g and QT-43.7 b: the head has a working record at the company without a last
 * working day, linked to an active account that is not the caller's. `null` when it may be. A record
 * of another company is not found, and answers as having no record there.
 */
export const checkHeadCandidate = (
  candidate: IHeadCandidate | null,
  callerId: string,
): IApiFieldError | null => {
  const refuse = (code: EApiErrorCode, mentions: string[] = []): IApiFieldError =>
    fieldError('headEmployeeId', code, mentions);
  if (candidate?.status !== EmployeeStatus.ACTIVE) {
    return refuse(EApiErrorCode.DepartmentHeadNotEmployed);
  }
  if (candidate.userId === null) {
    return refuse(EApiErrorCode.DepartmentHeadNotLinked);
  }
  if (!candidate.isUserActive) {
    return refuse(
      EApiErrorCode.UserLocked,
      candidate.userName === null ? [] : [candidate.userName],
    );
  }
  if (candidate.resignationDate !== null) {
    return refuse(EApiErrorCode.PersonHasResignation, [
      candidate.userName ?? '',
      candidate.resignationDate,
      candidate.companyName,
    ]);
  }
  return candidate.userId === callerId ? refuse(EApiErrorCode.CannotActOnSelf) : null;
};

/** UC 4.7, 5c and QT-20 e: who is still in a department that is to stop, the employees first. */
export const findStaffLeft = ({
  activeEmployees,
  headUserId,
}: {
  activeEmployees: number;
  headUserId: string | null;
}): TDepartmentStaffIssue[] => [
  ...(activeEmployees > 0
    ? [{ code: EDepartmentStaffIssue.ActiveEmployees, count: activeEmployees }]
    : []),
  ...(headUserId === null ? [] : [{ code: EDepartmentStaffIssue.Head }]),
];

export interface IHrWriteRights {
  canCreate: boolean;
  canUpdate: boolean;
  canDelete: boolean;
}

/**
 * The writes of "Phòng ban" the caller may do (UC 4.7, 6b): the cell of the FIN-01-HR row at the
 * working company, no administrator role anywhere (QT-31.6), an active working company (QT-16.2).
 * The routes check the same again.
 */
export const computeHrWriteRights = ({
  held,
  isAdministrator,
  isWorkingCompanyActive,
}: {
  held: readonly string[];
  isAdministrator: boolean;
  isWorkingCompanyActive: boolean;
}): IHrWriteRights => {
  const may = (action: EPermissionAction): boolean =>
    !isAdministrator && isWorkingCompanyActive && hasPermission(held, EAuditModule.Fin01Hr, action);
  return {
    canCreate: may(EPermissionAction.Create),
    canUpdate: may(EPermissionAction.Update),
    canDelete: may(EPermissionAction.Delete),
  };
};

/** The buttons of one row. 5a, 5b, 5c and 6a are answered when the action is sent. */
export const computeDepartmentActions = (
  { canUpdate, canDelete }: IHrWriteRights,
  status: EDepartmentStatus,
): IDepartmentActions => ({
  canEdit: canUpdate,
  canDeactivate: canDelete && status === EDepartmentStatus.Active,
  canReactivate: canDelete && status === EDepartmentStatus.Inactive,
  canDelete,
});
