import {
  apiClient,
  composeHistoryQuery,
  emptyResponseSchema,
  recordHistoryPageSchema,
} from '@/lib';

import {
  departmentFormOptionsSchema,
  departmentSavedSchema,
  departmentSchema,
  departmentTreeSchema,
} from './schemas';

import type {
  ICreateDepartmentInput,
  IDepartment,
  IDepartmentFormOptions,
  IDepartmentSaved,
  IDepartmentTree,
  IRecordHistoryEntry,
} from '@finny/shared';

import type { IHistoryPage, IHistoryRange, IPaginatedResponse } from '@/lib';

import type { IUpdateDepartmentVariables } from './types';

const departmentPath = (id: string): string => `/departments/${encodeURIComponent(id)}`;

/** The whole tree of the working company, depth first (FIN-01 UC 4.7, step 1). */
export const getDepartmentTree = async (): Promise<IDepartmentTree> =>
  apiClient('/departments', departmentTreeSchema);

export const getDepartmentCreateOptions = async (): Promise<IDepartmentFormOptions> =>
  apiClient('/departments/form-options', departmentFormOptionsSchema);

export const getDepartmentEditOptions = async (id: string): Promise<IDepartmentFormOptions> =>
  apiClient(`${departmentPath(id)}/form-options`, departmentFormOptionsSchema);

/** "Lịch sử thay đổi" of a department, newest first, narrowed to `range` (UC 4.7, step 7). */
export const getDepartmentHistory = async (
  id: string,
  range: IHistoryRange,
  page: IHistoryPage,
): Promise<IPaginatedResponse<IRecordHistoryEntry>> =>
  apiClient(
    `${departmentPath(id)}/history?${composeHistoryQuery(range, page)}`,
    recordHistoryPageSchema,
  );

export const createDepartment = async (input: ICreateDepartmentInput): Promise<IDepartmentSaved> =>
  apiClient('/departments', departmentSavedSchema, { method: 'POST', body: JSON.stringify(input) });

export const updateDepartment = async ({
  id,
  input,
}: IUpdateDepartmentVariables): Promise<IDepartmentSaved> =>
  apiClient(departmentPath(id), departmentSavedSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

/** Step 5, before the question: refused by 5a and 5c, changes nothing. */
export const checkDepartmentDeactivation = async (id: string): Promise<void> =>
  apiClient(`${departmentPath(id)}/deactivate/checks`, emptyResponseSchema, {
    method: 'POST',
    body: '{}',
  });

export const deactivateDepartment = async (id: string): Promise<IDepartment> =>
  apiClient(`${departmentPath(id)}/deactivate`, departmentSchema, { method: 'POST', body: '{}' });

export const reactivateDepartment = async (id: string): Promise<IDepartment> =>
  apiClient(`${departmentPath(id)}/reactivate`, departmentSchema, { method: 'POST', body: '{}' });

export const deleteDepartment = async (id: string): Promise<void> =>
  apiClient(departmentPath(id), emptyResponseSchema, { method: 'DELETE' });
