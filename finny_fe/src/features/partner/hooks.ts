import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useQueryStates } from 'nuqs';

import {
  addPartnerAlias,
  createPartner,
  createPartnerGroup,
  mergePartners,
  updatePartner,
  updatePartnerGroup,
} from './api';
import {
  partnerDetailOptions,
  partnerDuplicateListOptions,
  partnerGroupKeys,
  partnerGroupListOptions,
  partnerKeys,
  partnerListOptions,
} from './queries';
import { partnerListSearchParams } from './search-params';

import type {
  IPartnerDuplicateQuery,
  IPartnerGroupListQuery,
  IPartnerListQuery,
} from '@finny/shared';

/** Search text, filters and page of the partner list, kept in the URL. */
export const usePartnerListParams = () => useQueryStates(partnerListSearchParams);

/** The previous page stays on screen while the next one loads, so a table does not flash empty. */
export const usePartnersQuery = (filter: IPartnerListQuery) =>
  useQuery({ ...partnerListOptions(filter), placeholderData: keepPreviousData });

export const usePartnerQuery = (id: string) => useQuery(partnerDetailOptions(id));

export const usePartnerDuplicatesQuery = (filter: IPartnerDuplicateQuery) =>
  useQuery({ ...partnerDuplicateListOptions(filter), placeholderData: keepPreviousData });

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

export const useMergePartnersMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: mergePartners,
    // Every partner of the merge changed, the duplicate groups too, and so did group member counts.
    onSuccess: async (partner) => {
      queryClient.setQueryData(partnerKeys.detail(partner.id), partner);
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: partnerKeys.all }),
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
