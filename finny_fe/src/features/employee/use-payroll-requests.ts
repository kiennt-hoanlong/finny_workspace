import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { rejectPayrollRequest } from './api';
import {
  employeeKeys,
  payrollApprovalOptions,
  payrollRequestKeys,
  payrollRequestsOptions,
  pendingApprovalsOptions,
} from './queries';

import type { EPayrollRequestStatus } from '@finny/shared';

export const usePayrollRequestsQuery = (employeeId: string, status: EPayrollRequestStatus | '') =>
  useQuery(payrollRequestsOptions(employeeId, status));

export const usePendingApprovalsQuery = () => useQuery(pendingApprovalsOptions);

export const usePayrollApprovalQuery = (id: string) => useQuery(payrollApprovalOptions(id));

/** A decision changes the record, its requests and the confirmers' list. */
export const useRefreshAfterPayrollDecision = () => {
  const queryClient = useQueryClient();
  return async (): Promise<void> => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
      // Not the dialog itself: reading it again would log one more opening.
      queryClient.invalidateQueries({ queryKey: payrollRequestKeys.pendingForMe() }),
    ]);
  };
};

export const useRejectPayrollRequestMutation = () => {
  const refresh = useRefreshAfterPayrollDecision();
  return useMutation({ mutationFn: rejectPayrollRequest, onSuccess: refresh });
};
