import { queryOptions } from '@tanstack/react-query';

import { getApproverStatus } from './api';

export const pendingApprovalKeys = {
  all: ['pending-approvals'] as const,
  approverStatus: () => [...pendingApprovalKeys.all, 'approver-status'] as const,
};

/**
 * A role given or taken away, or a head of department changed, by someone else changes the answer:
 * it is never served from the cache without being asked for again.
 */
export const approverStatusOptions = queryOptions({
  queryKey: pendingApprovalKeys.approverStatus(),
  queryFn: async ({ signal }) => getApproverStatus(signal),
  staleTime: 0,
});
