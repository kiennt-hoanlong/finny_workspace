import { payrollRequestRowsSchema, toPayrollRequestQuery } from '@/features/payroll-request';
import {
  apiClient,
  composeConfirmPasswordHeaders,
  composeHistoryQuery,
  emptyResponseSchema,
  recordHistoryPageSchema,
} from '@/lib';

import {
  employeeDetailSchema,
  employeeFormOptionsSchema,
  employeeListActionsSchema,
  employeeListPageSchema,
  payrollApprovalSchema,
  pendingApprovalsSchema,
  rehireRecordedSchema,
  resignationRecordedSchema,
  revealedFieldSchema,
} from './schemas';

import type {
  EEmployeePersonalField,
  ICreateEmployeeInput,
  ICreatePriorLeaverInput,
  IEmployeeDetail,
  IEmployeeFormOptions,
  IEmployeeListActions,
  IEmployeeListQuery,
  IEmployeeListRow,
  IPayrollApproval,
  IPayrollRequestFilter,
  IPayrollRequestRow,
  IPendingApprovalRow,
  IRecordHistoryEntry,
  IRehireRecorded,
  IResignationRecorded,
  IRevealedEmployeeField,
} from '@finny/shared';

import type { IHistoryPage, IHistoryRange, IPaginatedResponse } from '@/lib';

import type {
  ICancelStepVariables,
  IDeleteEmployeeVariables,
  IRehireVariables,
  IResignationVariables,
  IUpdateEmployeeVariables,
} from './types';

const employeePath = (id: string): string => `/employees/${encodeURIComponent(id)}`;
const requestPath = (id: string): string => `/payroll-requests/${encodeURIComponent(id)}`;
const asJson = (body: unknown) => ({ body: JSON.stringify(body) });

/** FIN-01 UC 4.8, step 1: a page of the records of the working company, by code (Bảng 3.8). */
export const getEmployeePage = async (
  query: IEmployeeListQuery,
  signal?: AbortSignal,
): Promise<IPaginatedResponse<IEmployeeListRow>> => {
  const params = new URLSearchParams();
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== '' && value !== false) params.set(key, String(value));
  });
  return apiClient(`/employees?${params.toString()}`, employeeListPageSchema, { signal });
};

/** 2a: whether the caller may add a record here. */
export const getEmployeeListActions = async (): Promise<IEmployeeListActions> =>
  apiClient('/employees/actions', employeeListActionsSchema);

export const getEmployee = async (id: string, signal?: AbortSignal): Promise<IEmployeeDetail> =>
  apiClient(employeePath(id), employeeDetailSchema, { signal });

export const getEmployeeFormOptions = async (): Promise<IEmployeeFormOptions> =>
  apiClient('/employees/form-options', employeeFormOptionsSchema);

/** "Lịch sử thay đổi" of a record, newest first, narrowed to `range` (QT-34 e). */
export const getEmployeeHistory = async (
  id: string,
  range: IHistoryRange,
  page: IHistoryPage,
): Promise<IPaginatedResponse<IRecordHistoryEntry>> =>
  apiClient(
    `${employeePath(id)}/history?${composeHistoryQuery(range, page)}`,
    recordHistoryPageSchema,
  );

/** "Hiện" (QT-21a d): each call is logged by the backend. */
export const revealEmployeeField = async ({
  id,
  field,
}: {
  id: string;
  field: EEmployeePersonalField;
}): Promise<IRevealedEmployeeField> =>
  apiClient(`${employeePath(id)}/reveal`, revealedFieldSchema, {
    method: 'POST',
    ...asJson({ field }),
  });

export const createEmployee = async (input: ICreateEmployeeInput): Promise<IEmployeeDetail> =>
  apiClient('/employees', employeeDetailSchema, { method: 'POST', ...asJson(input) });

/** Someone who left before the group used Finny (QT-43.8): saved resigned, without an account. */
export const createPriorLeaver = async (input: ICreatePriorLeaverInput): Promise<IEmployeeDetail> =>
  apiClient('/employees/prior-leavers', employeeDetailSchema, { method: 'POST', ...asJson(input) });

export const updateEmployee = async ({
  id,
  input,
}: IUpdateEmployeeVariables): Promise<IEmployeeDetail> =>
  apiClient(employeePath(id), employeeDetailSchema, { method: 'PATCH', ...asJson(input) });

export const saveResignation = async ({
  id,
  input,
  isChange,
}: IResignationVariables): Promise<IResignationRecorded> =>
  apiClient(`${employeePath(id)}/resignation`, resignationRecordedSchema, {
    method: isChange ? 'PATCH' : 'POST',
    ...asJson(input),
  });

const composeVersionQuery = (updatedAt: string): string =>
  new URLSearchParams({ updatedAt }).toString();

export const cancelResignation = async ({
  id,
  updatedAt,
}: ICancelStepVariables): Promise<IEmployeeDetail> =>
  apiClient(
    `${employeePath(id)}/resignation?${composeVersionQuery(updatedAt)}`,
    employeeDetailSchema,
    { method: 'DELETE' },
  );

export const saveRehire = async ({
  id,
  input,
  isChange,
}: IRehireVariables): Promise<IRehireRecorded> =>
  apiClient(`${employeePath(id)}/rehire`, rehireRecordedSchema, {
    method: isChange ? 'PATCH' : 'POST',
    ...asJson(input),
  });

export const cancelRehire = async ({
  id,
  updatedAt,
}: ICancelStepVariables): Promise<IEmployeeDetail> =>
  apiClient(`${employeePath(id)}/rehire?${composeVersionQuery(updatedAt)}`, employeeDetailSchema, {
    method: 'DELETE',
  });

export const deleteEmployee = async ({
  id,
  acknowledged,
}: IDeleteEmployeeVariables): Promise<void> => {
  const query = acknowledged.map((code) => `acknowledged=${encodeURIComponent(code)}`).join('&');
  return apiClient(`${employeePath(id)}${query ? `?${query}` : ''}`, emptyResponseSchema, {
    method: 'DELETE',
  });
};

/** Sending 5: the requests of a record the filter keeps, for whoever holds View of FIN-01-HR at its company. */
export const getPayrollRequests = async (
  employeeId: string,
  filter: IPayrollRequestFilter,
): Promise<IPayrollRequestRow[]> => {
  const query = new URLSearchParams(toPayrollRequestQuery(filter)).toString();
  return apiClient(
    `${employeePath(employeeId)}/payroll-requests${query ? `?${query}` : ''}`,
    payrollRequestRowsSchema,
  );
};

export const getPendingApprovals = async (): Promise<IPendingApprovalRow[]> =>
  apiClient('/payroll-requests/pending-for-me', pendingApprovalsSchema);

/** D1, D2: opening it is logged by the backend. */
export const getPayrollApproval = async (id: string): Promise<IPayrollApproval> =>
  apiClient(requestPath(id), payrollApprovalSchema);

/**
 * D3b, D3c, D3f, D3g as "Xác nhận" is pressed, nothing written: the password is asked for only
 * once these pass (confirming, step 3).
 */
export const checkPayrollApproval = async (id: string): Promise<void> =>
  apiClient(`${requestPath(id)}/approve/checks`, emptyResponseSchema, {
    method: 'POST',
    body: '{}',
  });

export const approvePayrollRequest = async ({
  id,
  password,
}: {
  id: string;
  password: string;
}): Promise<void> =>
  apiClient(`${requestPath(id)}/approve`, emptyResponseSchema, {
    method: 'POST',
    body: '{}',
    headers: composeConfirmPasswordHeaders(password),
  });

export const rejectPayrollRequest = async ({
  id,
  reason,
}: {
  id: string;
  reason: string;
}): Promise<void> =>
  apiClient(`${requestPath(id)}/reject`, emptyResponseSchema, {
    method: 'POST',
    ...asJson({ reason }),
  });
