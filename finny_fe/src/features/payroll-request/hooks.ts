import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { getPayrollDocument, withdrawMyPayrollRequest } from './api';
import { myPayrollRequestKeys, myPayrollRequestsOptions } from './queries';

import type { EPayrollRequestStatus } from '@finny/shared';

export const useMyPayrollRequestsQuery = (employeeId: string, status: EPayrollRequestStatus | '') =>
  useQuery(myPayrollRequestsOptions(employeeId, status));

/** The lists of the user's own requests are read again once one was sent or withdrawn. */
export const useRefreshMyPayrollRequests = () => {
  const queryClient = useQueryClient();
  return async (): Promise<void> =>
    queryClient.invalidateQueries({ queryKey: myPayrollRequestKeys.all });
};

export const useWithdrawMyPayrollRequestMutation = () =>
  useMutation({ mutationFn: withdrawMyPayrollRequest });

/** "Mở": the bytes of a bank document; the row hands them to the browser. */
export const useOpenPayrollDocumentMutation = () => useMutation({ mutationFn: getPayrollDocument });
