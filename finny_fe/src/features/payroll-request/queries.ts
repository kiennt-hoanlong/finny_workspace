import { queryOptions } from '@tanstack/react-query';

import { getMyPayrollRequests } from './api';

import type { IPayrollRequestFilter } from '@finny/shared';

export const myPayrollRequestKeys = {
  all: ['my-payroll-requests'] as const,
  list: (employeeId: string, filter: IPayrollRequestFilter) =>
    [...myPayrollRequestKeys.all, employeeId, filter] as const,
};

/** A request changes with someone else's decision: read again each time the page shows. */
export const myPayrollRequestsOptions = (employeeId: string, filter: IPayrollRequestFilter) =>
  queryOptions({
    queryKey: myPayrollRequestKeys.list(employeeId, filter),
    queryFn: async ({ signal }) => getMyPayrollRequests(employeeId, filter, signal),
    staleTime: 0,
  });
