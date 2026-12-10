import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import {
  addPartnerAlias,
  createPartner,
  createPartnerGroup,
  deletePartner,
  exportPartners,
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
    // The partner lists change, and so does the member count of its groups.
    onSuccess: async () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: partnerKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: partnerGroupKeys.lists() }),
      ]),
  });
};

export const useUpdatePartnerMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: updatePartner,
    onSuccess: async (partner) => {
      queryClient.setQueryData(partnerKeys.detail(partner.id), partner);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: partnerKeys.lists() }),
        queryClient.invalidateQueries({ queryKey: partnerGroupKeys.lists() }),
      ]);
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
 * "Xóa" (UC 4.8): the partner's page no longer opens, so its keys are dropped rather than read
 * again; the lists, the merge suggestions and the code changes it took part in are read again.
 */
export const useDeletePartnerMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: deletePartner,
    onSuccess: async (_data, id) => {
      queryClient.removeQueries({ queryKey: partnerKeys.detail(id) });
      await Promise.all(
        [partnerKeys.all, partnerMergeSuggestionKeys.all, partnerCodeChangeKeys.all].map(
          async (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      );
    },
  });
};

/** "Hiện": the numbers stay in the component that asked, never in the cache. */
export const useRevealPartnerNumbersMutation = () =>
  useMutation({ mutationFn: revealPartnerNumbers });

/** "Xuất ra Excel": the rows go to the file, never to the cache. */
export const useExportPartnersMutation = () => useMutation({ mutationFn: exportPartners });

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
