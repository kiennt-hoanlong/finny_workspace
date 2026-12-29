import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  approvePartnerCodeChange,
  createPartnerCodeChange,
  rejectPartnerCodeChange,
  withdrawPartnerCodeChange,
} from './api';
import {
  partnerCodeChangeDetailOptions,
  partnerCodeChangeKeys,
  partnerCodeChangePreviewOptions,
  partnerCodeChangesWaitingForMeOptions,
  partnerKeys,
  pendingPartnerCodeChangeOptions,
} from './queries';

import type { IApprovePartnerCodeChangeInput, IPartnerCodeChange } from '@finny/shared';

import type { IUpdateVariables } from './types';

/** The request page (design 4.10), by the id the link in the notice carries. */
export const usePartnerCodeChangeQuery = (id: string) =>
  useQuery(partnerCodeChangeDetailOptions(id));

/**
 * The partner's request waiting for approval, or `null`: the notice on the partner page, and why
 * "Đổi mã" is locked (UC 4.10 3c).
 */
export const usePendingPartnerCodeChangeQuery = (partnerId: string) =>
  useQuery(pendingPartnerCodeChangeOptions(partnerId));

/** The steps the caller's request would take, for the send dialog: read while it is open. */
export const usePartnerCodeChangePreviewQuery = ({ enabled }: { enabled: boolean }) =>
  useQuery({ ...partnerCodeChangePreviewOptions, enabled });

/** "Đề nghị chờ tôi duyệt": the requests whose waiting step the caller decides, oldest first. */
export const usePartnerCodeChangesWaitingForMeQuery = () =>
  useQuery(partnerCodeChangesWaitingForMeOptions);

/**
 * Every command answers with the request as it stands after it. Whatever the outcome, the
 * partner's keys are read again: its code, or its pending request, may have changed, by this
 * command or by someone else's. So is the list of requests waiting for the caller, which a
 * decision empties of the request. A failed command reads the requests again too: the request was
 * decided meanwhile (`PARTNER_CODE_CHANGE_DECIDED`), or is no longer the caller's to decide.
 * `onDone` comes last, even once the page was left (`useUpdatePartnerMutation`).
 */
const useCodeChangeCommand = <TVariables>(
  mutationFn: (variables: TVariables) => Promise<IPartnerCodeChange>,
  onDone?: (change: IPartnerCodeChange, sent: TVariables) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: async (change) => {
      const queryKey = partnerCodeChangeKeys.detail(change.id);
      // A read that began before the command would put back the request as it was.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, change);
      await queryClient.invalidateQueries({ queryKey: partnerCodeChangeKeys.waitingForMe() });
    },
    onError: async () => queryClient.invalidateQueries({ queryKey: partnerCodeChangeKeys.all }),
    onSettled: async (change, _error, sent) => {
      await queryClient.invalidateQueries({ queryKey: partnerKeys.all });
      if (change) onDone?.(change, sent);
    },
  });
};

/** "Gửi duyệt": the request comes back waiting, and `data.id` is the page to open. */
export const useCreatePartnerCodeChangeMutation = () =>
  useCodeChangeCommand(createPartnerCodeChange);

/** "Duyệt". After the last step, `data.misaCompanies` gives the MISA reminder (QT-25 d). */
export const useApprovePartnerCodeChangeMutation = (
  onDone?: (
    change: IPartnerCodeChange,
    sent: IUpdateVariables<IApprovePartnerCodeChangeInput>,
  ) => void,
) => useCodeChangeCommand(approvePartnerCodeChange, onDone);

/** "Từ chối", with the reason: the request closes and the code stays. */
export const useRejectPartnerCodeChangeMutation = (onDone?: (change: IPartnerCodeChange) => void) =>
  useCodeChangeCommand(rejectPartnerCodeChange, onDone);

/** "Rút đề nghị": only the submitter, while the request waits. */
export const useWithdrawPartnerCodeChangeMutation = (
  onDone?: (change: IPartnerCodeChange) => void,
) => useCodeChangeCommand(withdrawPartnerCodeChange, onDone);
