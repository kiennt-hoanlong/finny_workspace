import { queryOptions } from '@tanstack/react-query';

import { getApprovals } from './api';

export const approvalKeys = {
  all: ['approvals'] as const,
  list: () => [...approvalKeys.all, 'list'] as const,
};

/** Decided by someone else at any moment: read again whenever the screen comes back. */
export const approvalListOptions = () =>
  queryOptions({
    queryKey: approvalKeys.list(),
    queryFn: async ({ signal }) => getApprovals(signal),
    staleTime: 0,
  });
