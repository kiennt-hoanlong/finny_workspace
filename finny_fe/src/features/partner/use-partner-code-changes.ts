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
  partnerKeys,
  pendingPartnerCodeChangeOptions,
} from './queries';

import type { IPartnerCodeChange } from '@finny/shared';

/** The request page (design 4.10), by the id the link in the Lark message carries. */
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

/**
 * Every command answers with the request as it stands after it. Whatever the outcome, the
 * partner's keys are read again: its code, or its pending request, may have changed, by this
 * command or by someone else's. A failed command reads the requests again too: the request was
 * decided meanwhile (`PARTNER_CODE_CHANGE_DECIDED`), or is no longer the caller's to decide.
 */
const useCodeChangeCommand = <TVariables>(
  mutationFn: (variables: TVariables) => Promise<IPartnerCodeChange>,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (change) => {
      queryClient.setQueryData(partnerCodeChangeKeys.detail(change.id), change);
    },
    onError: async () => queryClient.invalidateQueries({ queryKey: partnerCodeChangeKeys.all }),
    onSettled: async () => queryClient.invalidateQueries({ queryKey: partnerKeys.all }),
  });
};

/** "Gửi duyệt": the request comes back waiting, and `data.id` is the page to open. */
export const useCreatePartnerCodeChangeMutation = () =>
  useCodeChangeCommand(createPartnerCodeChange);

/** "Duyệt". After the last step, `data.misaCompanies` gives the MISA reminder (QT-25 d). */
export const useApprovePartnerCodeChangeMutation = () =>
  useCodeChangeCommand(approvePartnerCodeChange);

/** "Từ chối", with the reason: the request closes and the code stays. */
export const useRejectPartnerCodeChangeMutation = () =>
  useCodeChangeCommand(rejectPartnerCodeChange);

/** "Rút yêu cầu": only the submitter, while the request waits. */
export const useWithdrawPartnerCodeChangeMutation = () =>
  useCodeChangeCommand(withdrawPartnerCodeChange);
