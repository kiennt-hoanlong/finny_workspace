import { EApiErrorCode } from '@finny/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib';

import { removePartnerAlias } from './api';
import { isPartnerRemoved } from './partner-error-text';
import {
  partnerAliasListOptions,
  partnerCodeChangeListOptions,
  partnerHistoryOptions,
  partnerKeys,
  partnerProvenanceOptions,
} from './queries';

import type { IHistoryRange } from '@/lib';

/** "Tên gọi khác" of the partner page (UC 4.3 step 5), newest first. */
export const usePartnerAliasesQuery = (partnerId: string) =>
  useQuery(partnerAliasListOptions(partnerId));

/** Where the partner and its old codes come from (UC 4.3 step 1). */
export const usePartnerProvenanceQuery = (partnerId: string) =>
  useQuery(partnerProvenanceOptions(partnerId));

/** "Yêu cầu đổi mã" of the partner page (UC 4.3 step 1), newest first. */
export const usePartnerCodeChangesQuery = (partnerId: string) =>
  useQuery(partnerCodeChangeListOptions(partnerId));

/** "Lịch sử thay đổi" of the partner page (UC 4.3 step 3), 20 changes at a time. */
export const usePartnerHistoryQuery = (partnerId: string, range: IHistoryRange) =>
  useInfiniteQuery(partnerHistoryOptions(partnerId, range));

/**
 * "Xóa" of an alias (UC 4.3 5a): a search no longer finds the partner by it. After a refusal the
 * names are read again, without waiting for them: the refusal is told at once. A partner merged
 * meanwhile is read again too, so that its page shows it merged; one deleted meanwhile has nothing
 * left to read. `onDone` comes last, even once the page was left (`useUpdatePartnerMutation`).
 */
export const useRemovePartnerAliasMutation = (onDone: () => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removePartnerAlias,
    onSuccess: async (partner) => {
      queryClient.setQueryData(partnerKeys.detail(partner.id), partner);
      void queryClient.invalidateQueries({ queryKey: partnerKeys.histories(partner.id) });
      await Promise.all(
        [partnerKeys.aliases(partner.id), partnerKeys.lists()].map(async (queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      onDone();
    },
    onError: (error, { id }) => {
      if (isPartnerRemoved(error)) return;
      const merged = [partnerKeys.detail(id), partnerKeys.lists()];
      [
        partnerKeys.aliases(id),
        ...(hasErrorCode(error, EApiErrorCode.PartnerMerged) ? merged : []),
      ].forEach((queryKey) => {
        void queryClient.invalidateQueries({ queryKey });
      });
    },
  });
};
