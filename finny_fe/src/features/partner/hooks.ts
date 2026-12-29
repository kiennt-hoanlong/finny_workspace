import { EApiErrorCode } from '@finny/shared';
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import { hasErrorCode } from '@/lib';

import {
  addPartnerAlias,
  checkPartnerCode,
  createPartner,
  createPartnerGroup,
  deletePartner,
  exportPartners,
  findPartnerDuplicates,
  partnerOfSave,
  removePartnerAlias,
  revealPartnerNumbers,
  updatePartner,
  updatePartnerGroup,
} from './api';
import {
  internalCompanyListOptions,
  partnerCodeChangeKeys,
  partnerDetailOptions,
  partnerGroupKeys,
  partnerGroupListOptions,
  partnerKeys,
  partnerListOptions,
  partnerMergeSuggestionKeys,
} from './queries';
import { partnerListSearchParams } from './search-params';

import type { IPartnerGroupListQuery, IPartnerListQuery } from '@finny/shared';

/** Search text, filters and page of the partner list, kept in the URL. */
export const usePartnerListParams = () => useQueryStates(partnerListSearchParams);

/** The previous page stays on screen while the next one loads, so a table does not flash empty. */
export const usePartnersQuery = (filter: IPartnerListQuery) =>
  useQuery({ ...partnerListOptions(filter), placeholderData: keepPreviousData });

export const usePartnerQuery = (id: string) => useQuery(partnerDetailOptions(id));

/** The choices of "Pháp nhân tương ứng" on the partner form (QT-06). */
export const useInternalCompaniesQuery = () => useQuery(internalCompanyListOptions);

/** A form that offers groups asks for `{ isActive: true }`. */
export const usePartnerGroupsQuery = (filter: IPartnerGroupListQuery) =>
  useQuery({ ...partnerGroupListOptions(filter), placeholderData: keepPreviousData });

export const useCreatePartnerMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPartner,
    // The partner lists change, and so does the member count of its groups. A partner created
    // beside a likely duplicate may add merge suggestions (QT-22 f).
    onSuccess: async () =>
      Promise.all(
        [partnerKeys.lists(), partnerGroupKeys.lists(), partnerMergeSuggestionKeys.all].map(
          async (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      ),
  });
};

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
    // Someone saved the partner since the page read it, and nothing was saved: the partner is read
    // again, so the pages show their save. The edit form keeps the version it was filled from, so
    // its save is refused until the page is reloaded, as the message asks.
    onError: (error, { id }) => {
      if (hasErrorCode(error, EApiErrorCode.ChangedSinceRead)) {
        void queryClient.invalidateQueries({ queryKey: partnerKeys.detail(id) });
      }
    },
  });
};

/** "Dùng đối tác này": the name typed on the form becomes another name of the partner chosen. */
export const useAddPartnerAliasMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addPartnerAlias,
    // A search now finds the partner by that name too.
    onSuccess: async (partner) => {
      queryClient.setQueryData(partnerKeys.detail(partner.id), partner);
      await queryClient.invalidateQueries({ queryKey: partnerKeys.lists() });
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
 * (accounts, settings) are left to go, never read again into a 404. A 404 is a partner gone
 * already, deleted elsewhere or by a try that ran out of time: the page leaves all the same, so
 * the cache is cleared the same way before it does.
 */
export const useDeletePartnerMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deletePartner,
    onSettled: (_data, error, id) => {
      const isGone = error === null || hasErrorCode(error, EApiErrorCode.NotFound);
      if (!isGone) return;
      queryClient.removeQueries({ queryKey: partnerKeys.detail(id) });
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

/** "Xuất ra Excel": the rows go to the file, never to the cache, the mutation's included. */
export const useExportPartnersMutation = () =>
  useMutation({ mutationFn: exportPartners, gcTime: 0 });

/**
 * "Có phải là …?" (QT-21): the partners the form looks like. A mutation, not a query: the body
 * holds ID numbers in full (QT-34 c), which no query key may keep.
 */
export const useFindPartnerDuplicatesMutation = () =>
  useMutation({ mutationFn: findPartnerDuplicates, gcTime: 0 });

/** Whether a code is taken (QT-01). A mutation: asked on a button, anew each time, never shown. */
export const useCheckPartnerCodeMutation = () => useMutation({ mutationFn: checkPartnerCode });

export const useCreatePartnerGroupMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPartnerGroup,
    onSuccess: async () => queryClient.invalidateQueries({ queryKey: partnerGroupKeys.lists() }),
  });
};

export const useUpdatePartnerGroupMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePartnerGroup,
    // A partner shows the code and the name of each of its groups.
    onSuccess: async () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: partnerGroupKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: partnerKeys.all }),
      ]),
  });
};
