import { ADMIN_LIST_PAGE_SIZE } from '@finny/shared';

import { apiClient, emptyResponseSchema } from '@/lib';

import {
  departmentFormOptionsSchema,
  departmentSchema,
  departmentTreeSchema,
  recordHistoryPageSchema,
} from './schemas';

import type {
  ICreateDepartmentInput,
  IDepartment,
  IDepartmentFormOptions,
  IDepartmentTree,
  IRecordHistoryEntry,
} from '@finny/shared';

import type { IPaginatedResponse } from '@/lib';

import type { IUpdateDepartmentVariables } from './types';

const departmentPath = (id: string): string => `/departments/${encodeURIComponent(id)}`;

/** The whole tree of the working company, depth first (FIN-01 UC 4.7, step 1). */
export const getDepartmentTree = async (): Promise<IDepartmentTree> =>
  apiClient('/departments', departmentTreeSchema);

export const getDepartmentCreateOptions = async (): Promise<IDepartmentFormOptions> =>
  apiClient('/departments/form-options', departmentFormOptionsSchema);

export const getDepartmentEditOptions = async (id: string): Promise<IDepartmentFormOptions> =>
  apiClient(`${departmentPath(id)}/form-options`, departmentFormOptionsSchema);

/** The newest changes of a department, first page (FIN-01 UC 4.7, step 7). */
export const getDepartmentHistory = async (
  id: string,
): Promise<IPaginatedResponse<IRecordHistoryEntry>> =>
  apiClient(
    `${departmentPath(id)}/history?page=1&limit=${ADMIN_LIST_PAGE_SIZE}`,
    recordHistoryPageSchema,
  );

export const createDepartment = async (input: ICreateDepartmentInput): Promise<IDepartment> =>
  apiClient('/departments', departmentSchema, { method: 'POST', body: JSON.stringify(input) });

export const updateDepartment = async ({
  id,
  input,
}: IUpdateDepartmentVariables): Promise<IDepartment> =>
  apiClient(departmentPath(id), departmentSchema, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });

export const deactivateDepartment = async (id: string): Promise<IDepartment> =>
  apiClient(`${departmentPath(id)}/deactivate`, departmentSchema, { method: 'POST', body: '{}' });

export const deleteDepartment = async (id: string): Promise<void> =>
  apiClient(departmentPath(id), emptyResponseSchema, { method: 'DELETE' });
