import { EApiErrorCode, ERecordHistoryChange, ERecordHistoryField } from '@finny/shared';

import type {
  IDepartment,
  IDepartmentFormOptions,
  IDepartmentTreeRow,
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
};

export const toDepartmentFormValues = (department: IDepartment): TDepartmentFormValues => ({
  code: department.code,
  name: department.name,
  parentId: department.parentId ?? '',
  headEmployeeId: department.head?.employeeId ?? '',
});

/** The code never changes (QT-17 a): an edit sends the rest. */
export const toUpdateDepartmentInput = (
  { name, parentId, headEmployeeId }: TDepartmentFormInput,
  { updatedAt }: IDepartment,
): IUpdateDepartmentInput => ({ name, parentId, headEmployeeId, updatedAt });

/**
 * Note 3e: the chosen head does not hold the Manager role here (QT-26.1 c). It does not stop the
 * save.
 */
export const isHeadWithoutManagerRole = (
  { heads }: IDepartmentFormOptions,
  headEmployeeId: string,
): boolean => heads.some((head) => head.employeeId === headEmployeeId && !head.isManager);

/** The one sentence "Thêm phòng ban" draws under a field (Figma 736:295173): 3b. */
export const CREATE_DEPARTMENT_DRAWN_ERRORS: TDrawnFieldErrors<keyof TDepartmentFormInput> = {
  code: { [EApiErrorCode.DepartmentCodeTaken]: 'form.error.codeTaken' },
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

/**
 * Whether the viewer may act on some row: the sentence about the row buttons is drawn only for a
 * writer (Figma 736:295173), and the backend says per row what the viewer may do.
 */
export const hasRowActions = (rows: readonly IDepartmentTreeRow[]): boolean =>
  rows.some(({ actions }) => actions.canEdit || actions.canDeactivate || actions.canDelete);

/** A value of a history line as text. A department has no yes or no value. */
export const formatHistoryValue = (value: TRecordHistoryValue): string =>
  typeof value === 'string' ? value : '';
