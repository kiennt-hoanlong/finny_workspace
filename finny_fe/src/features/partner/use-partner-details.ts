import { EApiErrorCode } from '@finny/shared';
import { useInfiniteQuery, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib';

import { removePartnerAlias, removePartnerOldCode } from './api';
import { isPartnerRemoved } from './partner-error-text';
import {
  partnerAliasListOptions,
  partnerCodeChangeListOptions,
  partnerHistoryOptions,
  partnerKeys,
  partnerMergeListOptions,
  partnerMergeSnapshotOptions,
  partnerProvenanceOptions,
  partnerUsageOptions,
} from './queries';

import type { IPartner } from '@finny/shared';
import type { QueryKey } from '@tanstack/react-query';

import type { IHistoryRange } from '@/lib';

import type { IPartnerMergeRef, IUpdateVariables } from './types';

/** "Tên gọi khác" of the partner page (UC 4.3 step 5), newest first. */
export const usePartnerAliasesQuery = (partnerId: string) =>
  useQuery(partnerAliasListOptions(partnerId));

/** Where the partner and its old codes come from (UC 4.3 step 1). */
export const usePartnerProvenanceQuery = (partnerId: string) =>
  useQuery(partnerProvenanceOptions(partnerId));

/**
 * What the edit form (UC 4.2 S3a, S3b) and the dialogs of a bank account (UC 4.5 step 2) ask about
 * the partner besides its fields. The backend answers whoever may edit it.
 */
export const usePartnerUsageQuery = (partnerId: string) => useQuery(partnerUsageOptions(partnerId));

/** "Yêu cầu đổi mã" of the partner page (UC 4.3 step 1), newest first. */
export const usePartnerCodeChangesQuery = (partnerId: string) =>
  useQuery(partnerCodeChangeListOptions(partnerId));

/** "Lịch sử gộp" of the partner page (UC 4.3 step 6), newest first. */
export const usePartnerMergesQuery = (partnerId: string) =>
  useQuery(partnerMergeListOptions(partnerId));

/** "Xem bản chụp" of one of them. */
export const usePartnerMergeSnapshotQuery = (merge: IPartnerMergeRef) =>
  useQuery(partnerMergeSnapshotOptions(merge));

/** "Lịch sử thay đổi" of the partner page (UC 4.3 step 3), 20 changes at a time. */
export const usePartnerHistoryQuery = (partnerId: string, range: IHistoryRange) =>
  useInfiniteQuery(partnerHistoryOptions(partnerId, range));

/**
 * "Xóa" of a name or a code a search finds the partner by. `getListKey`: the part of the page that
 * lists them. After a refusal the list is read again, without waiting for it: the refusal is told at
 * once. A partner merged meanwhile is read again too, so that its page shows it merged; one deleted
 * meanwhile has nothing left to read. `onDone` comes last, even once the page was left
 * (`useUpdatePartnerMutation`).
 */
const useSearchTermRemoval = <TInput>(
  remove: (variables: IUpdateVariables<TInput>) => Promise<IPartner>,
  getListKey: (partnerId: string) => QueryKey,
  onDone: () => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: remove,
    onSuccess: async (partner) => {
      queryClient.setQueryData(partnerKeys.detail(partner.id), partner);
      void queryClient.invalidateQueries({ queryKey: partnerKeys.histories(partner.id) });
      await Promise.all(
        [getListKey(partner.id), partnerKeys.lists()].map(async (queryKey) =>
          queryClient.invalidateQueries({ queryKey }),
        ),
      );
      onDone();
    },
    onError: (error, { id }) => {
      if (isPartnerRemoved(error)) return;
      const merged = [partnerKeys.detail(id), partnerKeys.lists()];
      [getListKey(id), ...(hasErrorCode(error, EApiErrorCode.PartnerMerged) ? merged : [])].forEach(
        (queryKey) => {
          void queryClient.invalidateQueries({ queryKey });
        },
      );
    },
  });
};

/** "Xóa" of another name (UC 4.3 5a). */
export const useRemovePartnerAliasMutation = (onDone: () => void) =>
  useSearchTermRemoval(removePartnerAlias, partnerKeys.aliases, onDone);

/** "Xóa" of an old code, the one of an Excel row (UC 4.3 step 7): a new partner may have it then. */
export const useRemovePartnerOldCodeMutation = (onDone: () => void) =>
  useSearchTermRemoval(removePartnerOldCode, partnerKeys.provenance, onDone);
