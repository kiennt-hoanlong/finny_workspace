import { queryOptions } from '@tanstack/react-query';

import { getMyPayrollRequests } from './api';

import type { EPayrollRequestStatus } from '@finny/shared';

export const myPayrollRequestKeys = {
  all: ['my-payroll-requests'] as const,
  list: (employeeId: string, status: EPayrollRequestStatus | '') =>
    [...myPayrollRequestKeys.all, employeeId, status] as const,
};

/** A request changes with someone else's decision: read again each time the page shows. */
export const myPayrollRequestsOptions = (employeeId: string, status: EPayrollRequestStatus | '') =>
  queryOptions({
    queryKey: myPayrollRequestKeys.list(employeeId, status),
    queryFn: async ({ signal }) => getMyPayrollRequests(employeeId, status, signal),
    staleTime: 0,
  });
