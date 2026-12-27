import { EApiErrorCode, ERecordHistoryChange, ERecordHistoryField } from '@finny/shared';

import { getErrorTextKey, hasErrorCode, isApiError, pickDrawnFieldErrors } from '@/lib';

import type {
  IDepartment,
  IDepartmentFormOptions,
  IRecordHistoryEntry,
  IUpdateDepartmentInput,
  TRecordHistoryValue,
} from '@finny/shared';

import type { TDrawnFieldErrors } from '@/lib';

import type { TDepartmentFormInput, TDepartmentFormValues } from './schemas';

/** A department in a select: `QC · Bộ phận QC`. */
export const formatDepartmentRef = ({ code, name }: { code: string; name: string }): string =>
  `${code} · ${name}`;

export const EMPTY_DEPARTMENT_FORM: TDepartmentFormValues = {
  code: '',
  name: '',
  parentId: '',
  headEmployeeId: '',
  isHrDepartment: false,
};

export const toDepartmentFormValues = (department: IDepartment): TDepartmentFormValues => ({
  code: department.code,
  name: department.name,
  parentId: department.parentId ?? '',
  headEmployeeId: department.head?.employeeId ?? '',
  isHrDepartment: department.isHrDepartment,
});

/** The code never changes (QT-17 a): an edit sends the rest. */
export const toUpdateDepartmentInput = (
  { name, parentId, headEmployeeId, isHrDepartment }: TDepartmentFormInput,
  { updatedAt }: IDepartment,
): IUpdateDepartmentInput => ({ name, parentId, headEmployeeId, isHrDepartment, updatedAt });

/**
 * Note 3e: the chosen head does not hold the Manager role here (QT-26.1 c). It does not stop the
 * save.
 */
export const isHeadWithoutManagerRole = (
  { heads }: IDepartmentFormOptions,
  headEmployeeId: string,
): boolean => heads.some((head) => head.employeeId === headEmployeeId && !head.isManager);

const REQUIRED = { [EApiErrorCode.FieldRequired]: 'form.error.required' };

/**
 * The sentence under each field of "Thêm phòng ban" and "Sửa phòng ban" for a refusal of the
 * backend, as UC 4.7 words it (3a to 3d, 3f). Figma draws 3b; the others take the same place.
 */
export const DEPARTMENT_DRAWN_ERRORS: TDrawnFieldErrors<keyof TDepartmentFormInput> = {
  code: { ...REQUIRED, [EApiErrorCode.DepartmentCodeTaken]: 'form.error.codeTaken' },
  name: REQUIRED,
  parentId: { [EApiErrorCode.DepartmentParentInvalid]: 'form.error.parentInvalid' },
  headEmployeeId: {
    [EApiErrorCode.DepartmentHeadNotEmployed]: 'form.error.headNotEmployed',
    [EApiErrorCode.DepartmentHeadNotLinked]: 'form.error.headNotLinked',
    [EApiErrorCode.UserLocked]: 'form.error.headLocked',
    [EApiErrorCode.CannotActOnSelf]: 'form.error.headIsSelf',
  },
  isHrDepartment: { [EApiErrorCode.DepartmentHrFlagTaken]: 'form.error.hrFlagTaken' },
};

/**
 * What to say above the fields of a department dialog for a refusal that is not about one field:
 * a save made by someone else in between, a missing permission, a failure. `undefined` when every
 * refused field has its sentence.
 */
export const getDepartmentSaveErrorKey = (error: unknown): string | undefined => {
  if (!error) return undefined;
  if (hasErrorCode(error, EApiErrorCode.FieldsRejected)) {
    return pickDrawnFieldErrors(error, DEPARTMENT_DRAWN_ERRORS).length > 0
      ? undefined
      : 'common:error.unexpected';
  }
  if (hasErrorCode(error, EApiErrorCode.DepartmentChanged)) return 'common:error.changedSinceRead';
  return `common:${getErrorTextKey(error)}`;
};

/** Key of the "Việc" of a history line in the `department` namespace (Figma 739:97278). */
const HISTORY_FIELD_KEYS: Partial<Record<ERecordHistoryField, string>> = {
  [ERecordHistoryField.Name]: 'history.field.NAME',
  [ERecordHistoryField.Parent]: 'history.field.PARENT',
  [ERecordHistoryField.Head]: 'history.field.HEAD',
};

const HISTORY_CHANGE_KEYS: Partial<Record<ERecordHistoryChange, string>> = {
  [ERecordHistoryChange.Created]: 'history.change.CREATED',
  [ERecordHistoryChange.Deactivated]: 'history.change.DEACTIVATED',
  [ERecordHistoryChange.Reactivated]: 'history.change.REACTIVATED',
};

/** What a history line did, as a key; `undefined` for what a department never has. */
export const getHistoryChangeKey = ({ change, field }: IRecordHistoryEntry): string | undefined =>
  change === ERecordHistoryChange.Updated && field
    ? HISTORY_FIELD_KEYS[field]
    : HISTORY_CHANGE_KEYS[change];

/** The refusals the design draws as a red toast: 5a (824:13663), 5b (824:13399), 6a (824:14633). */
const REFUSAL_KEYS: readonly (readonly [EApiErrorCode, string])[] = [
  [EApiErrorCode.DepartmentHasActiveChildren, 'refusal.hasActiveChildren'],
  [EApiErrorCode.DepartmentParentInactive, 'refusal.parentInactive'],
  [EApiErrorCode.DepartmentInUse, 'refusal.inUse'],
];

export interface IDepartmentRefusalText {
  /** A key of the `department` namespace, or of `common` for a failure no rule explains. */
  key: string;
  ns: 'department' | 'common';
  /** 5b names the inactive parent by its code. */
  parent: string;
}

/** The sentence of a refused stop, reuse or delete. */
export const getDepartmentRefusalText = (error: unknown): IDepartmentRefusalText => {
  const parent = isApiError(error) ? (error.mentions[0] ?? '') : '';
  const refusal = REFUSAL_KEYS.find(([code]) => hasErrorCode(error, code));
  return refusal
    ? { key: refusal[1], ns: 'department', parent }
    : { key: getErrorTextKey(error), ns: 'common', parent };
};

/** A value of a history line as text. A department has no yes or no value. */
export const formatHistoryValue = (value: TRecordHistoryValue): string =>
  typeof value === 'string' ? value : '';
