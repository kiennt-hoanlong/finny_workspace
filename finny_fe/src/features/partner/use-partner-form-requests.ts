import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  addPartnerAlias,
  checkPartnerCode,
  createPartner,
  findPartnerDuplicates,
  partnerOfSave,
} from './api';
import {
  internalCompanyListOptions,
  partnerGroupKeys,
  partnerKeys,
  partnerMergeSuggestionKeys,
} from './queries';
import { readGroupsAfterRefusal } from './use-partner-groups';

import type { IPartnerWithSavedAlias, ISavedPartner } from '@finny/shared';

/** The choices of "Pháp nhân tương ứng" on the partner form (QT-06). */
export const useInternalCompaniesQuery = () => useQuery(internalCompanyListOptions);

/** Whether a code is taken (QT-01). A mutation: asked on a button, anew each time, never shown. */
export const useCheckPartnerCodeMutation = () => useMutation({ mutationFn: checkPartnerCode });

/**
 * "Có phải là …?" (QT-21): the partners the form looks like. A mutation, not a query: the body
 * holds ID numbers in full (QT-34 c), which no query key may keep.
 */
export const useFindPartnerDuplicatesMutation = () =>
  useMutation({ mutationFn: findPartnerDuplicates, gcTime: 0 });

/** `onDone`: see `useUpdatePartnerMutation`. It runs even once the form was left. */
export const useCreatePartnerMutation = (onDone: (created: ISavedPartner) => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPartner,
    // The partner lists change, and so does the member count of its groups. A partner created
    // beside a likely duplicate may add merge suggestions (QT-22 f).
    onSuccess: async (created) => {
      await Promise.all(
        [partnerKeys.lists(), partnerGroupKeys.lists(), partnerMergeSuggestionKeys.all].map(
          async (queryKey) => queryClient.invalidateQueries({ queryKey }),
        ),
      );
      onDone(created);
    },
    onError: (error) => readGroupsAfterRefusal(queryClient, error),
  });
};

/**
 * "Dùng đối tác này": the name typed on the form becomes another name of the partner chosen.
 * `onDone`: see `useUpdatePartnerMutation`. It runs even once the form was left.
 */
export const useAddPartnerAliasMutation = (onDone: (used: IPartnerWithSavedAlias) => void) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: addPartnerAlias,
    // A search now finds the partner by that name too.
    onSuccess: async (used) => {
      queryClient.setQueryData(partnerKeys.detail(used.id), partnerOfSave(used));
      await queryClient.invalidateQueries({ queryKey: partnerKeys.lists() });
      onDone(used);
    },
  });
};
