import { queryOptions } from '@tanstack/react-query';

import { KEPT_AFTER_WRITE } from '@/lib';

import { checkScreenAccess, getApprovalAccess } from './api';

import type { IScreenCheckInput } from '@finny/shared';

export const accessKeys = {
  all: ['access'] as const,
  screenCheck: (input: IScreenCheckInput) => [...accessKeys.all, 'screen-check', input] as const,
  /** Sending a request to the CEO makes it stale: the sender now sees the menu entry. */
  approvals: () => [...accessKeys.all, 'approvals'] as const,
};

export const approvalAccessOptions = () =>
  queryOptions({
    queryKey: accessKeys.approvals(),
    queryFn: async ({ signal }) => getApprovalAccess(signal),
  });

/**
 * One check, so one rejected line, a visit: kept while the page is open and dropped once it is
 * left. A refusal is the answer expected, so it is never asked again. A query that failed holds no
 * data and so counts as stale whatever `staleTime` says: without the three flags below, the window
 * coming back, the network returning or the gate mounting again would each log one more line.
 */
export const screenCheckOptions = (input: IScreenCheckInput) =>
  queryOptions({
    queryKey: accessKeys.screenCheck(input),
    queryFn: () => checkScreenAccess(input),
    staleTime: Infinity,
    meta: KEPT_AFTER_WRITE,
    gcTime: 0,
    retry: false,
    retryOnMount: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  });
