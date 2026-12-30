import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib';

import { deletePartner, partnerOfSave, revealPartnerNumbers, updatePartner } from './api';
import { isPartnerRemoved } from './partner-error-text';
import {
  partnerBalanceListOptions,
  partnerCodeChangeKeys,
  partnerDetailOptions,
  partnerGroupKeys,
  partnerKeys,
  partnerMergeSuggestionKeys,
} from './queries';
import { readGroupsAfterRefusal } from './use-partner-groups';

import type { IPartner, ISavedPartner, IUpdatePartnerInput } from '@finny/shared';

import type { IUpdateVariables } from './types';

/** Someone, or the user in another tab, saved the partner first. */
const CHANGED_CODES = [
  EApiErrorCode.RecordChanged,
  EApiErrorCode.RecordChangedByYou,
  EApiErrorCode.DoneBySomeoneElse,
] as const;

export const usePartnerQuery = (id: string) => useQuery(partnerDetailOptions(id));

/** What "Ngừng dùng" warns of (UC 4.8 1a). */
export const usePartnerBalancesQuery = (id: string) => useQuery(partnerBalanceListOptions(id));

/**
 * `onDone` runs once the partner is saved and what changed with it is read again. Like the `onDone`
 * of every write of this feature, it lives here rather than in `mutate`, whose callbacks TanStack
 * drops once the component is gone: a save goes on after its form was left, and tells that it is
 * done all the same (FIN-01 mục 6 dòng 19 g). It leads to another page only while the component is
 * still there (`useIsMounted`).
 */
export const useUpdatePartnerMutation = (
  onDone?: (saved: ISavedPartner, sent: IUpdateVariables<IUpdatePartnerInput>) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePartner,
    // Every change looks for duplicates again (merge suggestions), and the terms of the partner
    // are what a company that saved none applies.
    onSuccess: async (saved, sent) => {
      const partner = partnerOfSave(saved);
      queryClient.setQueryData(partnerKeys.detail(partner.id), partner);
      // The page under the message shows the partner as saved: its history follows, and its
      // aliases, which take in the old name of one in the books (QT-26 c).
      [partnerKeys.histories(partner.id), partnerKeys.aliases(partner.id)].forEach((queryKey) => {
        void queryClient.invalidateQueries({ queryKey });
      });
      await Promise.all(
        [
          partnerKeys.lists(),
          partnerGroupKeys.lists(),
          partnerMergeSuggestionKeys.all,
          partnerKeys.companySettings(partner.id),
        ].map(async (queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
      onDone?.(saved, sent);
    },
    // The partner may no longer be what the cache holds: the next page to open it reads it again.
    // One saved since the page read it is read again at once, so that the pages show that save: the
    // edit form keeps the version it was filled from, so its save is refused until the page is
    // reloaded, as the message asks. Not so after any other failure: a partner merged or deleted
    // since would take the place of the form and of its message.
    onError: (error, { id }) => {
      const refetchType = hasErrorCode(error, ...CHANGED_CODES) ? 'active' : 'none';
      [partnerKeys.detail(id), partnerKeys.histories(id)].forEach((queryKey) => {
        void queryClient.invalidateQueries({ queryKey, refetchType });
      });
      readGroupsAfterRefusal(queryClient, error);
    },
  });
};

/**
 * "Xóa" (UC 4.8): the partner's page no longer opens, so its detail is dropped rather than read
 * again. The lists, the merge suggestions and the code changes it took part in are read again
 * without waiting: the page that asked leaves at once, and the queries of the partner it shows
 * (accounts, settings) are left to go, never read again into a 404. A 404 is a partner that is not
 * there at all: the page leaves all the same, so the cache is cleared the same way before it does.
 * A partner someone else deleted first leaves the lists too, but its page stays: it says who did.
 * `onDone` comes last, even once the page was left (`useUpdatePartnerMutation`).
 */
export const useDeletePartnerMutation = (onDone: () => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deletePartner,
    onSettled: (_data, error, id) => {
      const isLeft = error === null || hasErrorCode(error, EApiErrorCode.NotFound);
      if (!isLeft && !isPartnerRemoved(error)) return;
      if (isLeft) queryClient.removeQueries({ queryKey: partnerKeys.detail(id) });
      [
        partnerKeys.lists(),
        partnerGroupKeys.lists(),
        partnerMergeSuggestionKeys.all,
        partnerCodeChangeKeys.all,
      ].forEach((queryKey) => {
        void queryClient.invalidateQueries({ queryKey });
      });
      if (error === null) onDone();
    },
  });
};

/**
 * "Hiện": the numbers stay with the component that asked, never in the cache. `gcTime: 0` drops
 * them from the mutation cache as soon as that component goes, or resets it. `updatedAt`: the
 * version of the partner they were asked for, which tells when they may be old.
 */
export const useRevealPartnerNumbersMutation = () =>
  useMutation({
    mutationFn: ({ id }: Pick<IPartner, 'id' | 'updatedAt'>) => revealPartnerNumbers(id),
    gcTime: 0,
  });
