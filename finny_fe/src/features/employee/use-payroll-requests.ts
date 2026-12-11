import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { approvePayrollRequest, rejectPayrollRequest, withdrawPayrollRequest } from './api';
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

/** A decision changes the record, its requests and the approvers' list. */
const usePayrollDecision = <TVariables>(mutationFn: (variables: TVariables) => Promise<void>) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: employeeKeys.all }),
        queryClient.invalidateQueries({ queryKey: payrollRequestKeys.all }),
      ]),
  });
};

export const useWithdrawPayrollRequestMutation = () => usePayrollDecision(withdrawPayrollRequest);

export const useApprovePayrollRequestMutation = () => usePayrollDecision(approvePayrollRequest);

export const useRejectPayrollRequestMutation = () => usePayrollDecision(rejectPayrollRequest);
