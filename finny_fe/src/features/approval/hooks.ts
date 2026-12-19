import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { useRefreshApprovalAccess } from '@/features/access';
import { usePasswordConfirmation } from '@/features/auth';

import { approveApproval, rejectApproval, uploadApprovalEvidence, withdrawApproval } from './api';
import { approvalKeys, approvalListOptions } from './queries';
import { approvalPageSearchParams } from './search-params';

import type { IApprovalRequest } from '@finny/shared';

import type { IApprovalSendDraft, TApprovalSend } from './types';

export const useApprovalPageParams = () => useQueryStates(approvalPageSearchParams);

export const useApprovalListQuery = () => useQuery(approvalListOptions());

/** The list and the detail read again; the records of the modules too (`onDone` of the caller). */
const useRefreshApprovals = () => {
  const queryClient = useQueryClient();
  return async () => queryClient.invalidateQueries({ queryKey: approvalKeys.all });
};

/**
 * "Xác nhận" (bước 6), once the question was answered: asks for the CEO's password, then the
 * backend checks everything again (6a). `onDone` runs once the request is read again.
 */
export const useApproveApproval = (onDone: (decided: IApprovalRequest) => void) => {
  const refresh = useRefreshApprovals();
  return usePasswordConfirmation<string, IApprovalRequest>({
    mutationFn: approveApproval,
    onSuccess: (decided) => {
      void refresh().then(() => onDone(decided));
    },
    // 6a, 6e, 6f: the refusal shows in the detail, above the two buttons (issue #24 phần 13).
    onRefusal: () => true,
  });
};

export const useRejectApprovalMutation = (onDone: (decided: IApprovalRequest) => void) => {
  const refresh = useRefreshApprovals();
  return useMutation({
    mutationFn: rejectApproval,
    onSuccess: async (decided) => {
      await refresh();
      onDone(decided);
    },
  });
};

/** "Rút yêu cầu" (4a) here, "Rút đề nghị" on the screen of the module. */
export const useWithdrawApprovalMutation = (onDone: (withdrawn: IApprovalRequest) => void) => {
  const refresh = useRefreshApprovals();
  return useMutation({
    mutationFn: withdrawApproval,
    onSuccess: async (withdrawn) => {
      await refresh();
      onDone(withdrawn);
    },
  });
};

/**
 * "Gửi" of the send dialog (FIN-21 4.9 bước 2): the evidence files go to the store first, then
 * the change of the module with their ids. A file the store did not keep sends nothing. Once
 * sent, the menu entry of the screen of requests may show for the sender.
 */
export const useApprovalSendMutation = <TData>(
  send: TApprovalSend<TData>,
  onSent: (data: TData) => void,
) => {
  const refreshAccess = useRefreshApprovalAccess();
  const refreshApprovals = useRefreshApprovals();
  return useMutation({
    mutationFn: async ({ reason, files }: IApprovalSendDraft) => {
      const uploaded = await Promise.all(files.map(uploadApprovalEvidence));
      return send({ reason, evidenceFileIds: uploaded.map(({ storedFileId }) => storedFileId) });
    },
    onSuccess: async (data) => {
      await Promise.all([refreshAccess(), refreshApprovals()]);
      onSent(data);
    },
  });
};
