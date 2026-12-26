import { infiniteQueryOptions, queryOptions } from '@tanstack/react-query';

import { HISTORY_PAGES } from '@/features/record-history';

import {
  getEmployee,
  getEmployeeFormOptions,
  getEmployeeHistory,
  getEmployeeListActions,
  getEmployeePage,
  getPayrollApproval,
  getPayrollRequests,
  getPendingApprovals,
} from './api';

import type { EPayrollRequestStatus, IEmployeeListQuery } from '@finny/shared';

import type { IHistoryRange } from '@/lib';

export const employeeKeys = {
  all: ['employees'] as const,
  lists: () => [...employeeKeys.all, 'list'] as const,
  list: (query: IEmployeeListQuery) => [...employeeKeys.lists(), query] as const,
  listActions: () => [...employeeKeys.all, 'list-actions'] as const,
  formOptions: () => [...employeeKeys.all, 'form-options'] as const,
  detail: (id: string) => [...employeeKeys.all, 'detail', id] as const,
  history: (id: string, range: IHistoryRange) =>
    [...employeeKeys.detail(id), 'history', range] as const,
  requests: (id: string, status: EPayrollRequestStatus | '') =>
    [...employeeKeys.detail(id), 'payroll-requests', status] as const,
};

/** The requests live with the record, and with the approvers' list. */
export const payrollRequestKeys = {
  all: ['payroll-requests'] as const,
  pendingForMe: () => [...payrollRequestKeys.all, 'pending-for-me'] as const,
  approval: (id: string) => [...payrollRequestKeys.all, 'approval', id] as const,
};

export const employeePageOptions = (query: IEmployeeListQuery) =>
  queryOptions({
    queryKey: employeeKeys.list(query),
    queryFn: async ({ signal }) => getEmployeePage(query, signal),
  });

export const employeeListActionsOptions = queryOptions({
  queryKey: employeeKeys.listActions(),
  queryFn: getEmployeeListActions,
});

/** Departments, managers and accounts change on other screens: read again when a form opens. */
export const employeeFormOptionsOptions = queryOptions({
  queryKey: employeeKeys.formOptions(),
  queryFn: getEmployeeFormOptions,
  staleTime: 0,
});

export const employeeDetailOptions = (id: string) =>
  queryOptions({
    queryKey: employeeKeys.detail(id),
    queryFn: async ({ signal }) => getEmployee(id, signal),
  });

export const employeeHistoryOptions = (id: string, range: IHistoryRange) =>
  infiniteQueryOptions({
    queryKey: employeeKeys.history(id, range),
    queryFn: async ({ pageParam }) => getEmployeeHistory(id, range, pageParam),
    ...HISTORY_PAGES,
  });

export const payrollRequestsOptions = (id: string, status: EPayrollRequestStatus | '') =>
  queryOptions({
    queryKey: employeeKeys.requests(id, status),
    queryFn: async () => getPayrollRequests(id, status),
  });

/** Requests come and go with other people's decisions. */
export const pendingApprovalsOptions = queryOptions({
  queryKey: payrollRequestKeys.pendingForMe(),
  queryFn: getPendingApprovals,
  staleTime: 0,
});

/** Opening the dialog is logged: read once per opening, never kept. */
export const payrollApprovalOptions = (id: string) =>
  queryOptions({
    queryKey: payrollRequestKeys.approval(id),
    queryFn: async () => getPayrollApproval(id),
    staleTime: 0,
    gcTime: 0,
  });
