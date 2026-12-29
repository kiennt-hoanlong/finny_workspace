import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import { createPartnerGroup, updatePartnerGroup } from './api';
import { partnerGroupKeys, partnerGroupListOptions, partnerKeys } from './queries';

import type { IPartnerGroupListQuery } from '@finny/shared';

/** A form that offers groups asks for `{ isActive: true }`. */
export const usePartnerGroupsQuery = (filter: IPartnerGroupListQuery) =>
  useQuery({ ...partnerGroupListOptions(filter), placeholderData: keepPreviousData });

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
