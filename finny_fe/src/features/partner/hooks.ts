import { EApiErrorCode } from '@finny/shared';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { hasErrorCode } from '@/lib';

import {
  deletePartner,
  partnerOfSave,
  removePartnerAlias,
  revealPartnerNumbers,
  updatePartner,
} from './api';
import { isPartnerRemoved } from './partner-error-text';
import {
  partnerBalanceListOptions,
  partnerCodeChangeKeys,
  partnerDetailOptions,
  partnerGroupKeys,
  partnerKeys,
  partnerMergeSuggestionKeys,
} from './queries';

/** Someone, or the user in another tab, saved the partner first. */
const CHANGED_CODES = [
  EApiErrorCode.RecordChanged,
  EApiErrorCode.RecordChangedByYou,
  EApiErrorCode.DoneBySomeoneElse,
] as const;

export const usePartnerQuery = (id: string) => useQuery(partnerDetailOptions(id));

/** What "Ngừng dùng" warns of (UC 4.8 1a). */
export const usePartnerBalancesQuery = (id: string) => useQuery(partnerBalanceListOptions(id));

export const useUpdatePartnerMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePartner,
    // Every change looks for duplicates again (merge suggestions), and the terms of the partner
    // are what a company that saved none applies.
    onSuccess: async (saved) => {
      const partner = partnerOfSave(saved);
      queryClient.setQueryData(partnerKeys.detail(partner.id), partner);
      await Promise.all(
        [
          partnerKeys.lists(),
          partnerGroupKeys.lists(),
          partnerMergeSuggestionKeys.all,
          partnerKeys.companySettings(partner.id),
        ].map(async (queryKey) => queryClient.invalidateQueries({ queryKey })),
      );
    },
    // The partner was saved since the page read it, and nothing was saved now: it is read again, so
    // the pages show that save. The edit form keeps the version it was filled from, so its save is
    // refused until the page is reloaded, as the message asks. A partner merged or deleted since is
    // for the page to read again: its new state would take the place of the form and its message.
    onError: (error, { id }) => {
      if (hasErrorCode(error, ...CHANGED_CODES)) {
        void queryClient.invalidateQueries({ queryKey: partnerKeys.detail(id) });
      }
    },
  });
};

/** Removes an alias on the partner page: a search no longer finds the partner by it. */
export const useRemovePartnerAliasMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: removePartnerAlias,
    onSuccess: async (partner) => {
      queryClient.setQueryData(partnerKeys.detail(partner.id), partner);
      await queryClient.invalidateQueries({ queryKey: partnerKeys.lists() });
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
 */
export const useDeletePartnerMutation = () => {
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
    },
  });
};

/**
 * "Hiện": the numbers stay with the component that asked, never in the cache. `gcTime: 0` drops
 * them from the mutation cache as soon as that component goes.
 */
export const useRevealPartnerNumbersMutation = () =>
  useMutation({ mutationFn: revealPartnerNumbers, gcTime: 0 });
