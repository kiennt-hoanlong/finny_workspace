import { EPartnerMergeSuggestionStatus } from '@finny/shared';
import { hashKey, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  confirmPartnerMerge,
  createPartnerMergeSuggestion,
  rejectPartnerMergeSuggestion,
} from './api';
import {
  partnerCodeChangeKeys,
  partnerKeys,
  partnerMergeSuggestionDetailOptions,
  partnerMergeSuggestionKeys,
  partnerMergeSuggestionListOptions,
} from './queries';

import type { IPartnerMergeSuggestion, IPartnerMergeSuggestionListQuery } from '@finny/shared';
import type { QueryKey } from '@tanstack/react-query';

/** "Đề xuất gộp", oldest first. */
export const usePartnerMergeSuggestionsQuery = (filter: IPartnerMergeSuggestionListQuery) =>
  useQuery(partnerMergeSuggestionListOptions(filter));

/** The N of "Đề xuất gộp (N)": the suggestions waiting. */
export const usePartnerMergeSuggestionPendingCountQuery = () =>
  useQuery({
    ...partnerMergeSuggestionListOptions({
      status: EPartnerMergeSuggestionStatus.Pending,
      limit: 1,
    }),
    select: (page) => page.meta.total,
  });

/** The compare page. */
export const usePartnerMergeSuggestionQuery = (id: string) =>
  useQuery(partnerMergeSuggestionDetailOptions(id));

/**
 * "Đề xuất gộp" on a partner's page: `data.suggestion.id` is the page to open, and
 * `data.isExisting` tells a pair that was already waiting (UC 4.9 1d).
 */
export const useCreatePartnerMergeSuggestionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPartnerMergeSuggestion,
    onSuccess: async ({ suggestion }) => {
      queryClient.setQueryData(partnerMergeSuggestionKeys.detail(suggestion.id), suggestion);
      await queryClient.invalidateQueries({ queryKey: partnerMergeSuggestionKeys.lists() });
    },
  });
};

/**
 * Confirming and rejecting answer with the suggestion as it stands after, which is cached as it
 * came. Every other suggestion query is marked stale: a merge closes the other suggestions of the
 * partner merged (QT-13.6). After a failed command this one is read again too: someone decided
 * first (`PARTNER_MERGE_SUGGESTION_DECIDED`), or a partner changed since the page was read.
 */
const useDecision = <TVariables>(
  mutationFn: (variables: TVariables) => Promise<IPartnerMergeSuggestion>,
  alsoTouched: readonly QueryKey[],
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (suggestion) => {
      queryClient.setQueryData(partnerMergeSuggestionKeys.detail(suggestion.id), suggestion);
    },
    onSettled: async (answered) => {
      const fresh = answered && hashKey(partnerMergeSuggestionKeys.detail(answered.id));
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: partnerMergeSuggestionKeys.all,
          predicate: ({ queryHash }) => queryHash !== fresh,
        }),
        ...alsoTouched.map(async (queryKey) => queryClient.invalidateQueries({ queryKey })),
      ]);
    },
  });
};

/**
 * "Xác nhận gộp". It changes both partners, rejects the other suggestions of the partner merged and
 * its code change waiting (QT-13.3 to QT-13.6). `data.decision` gives the message and the MISA
 * reminder.
 */
export const useConfirmPartnerMergeMutation = () =>
  useDecision(confirmPartnerMerge, [partnerKeys.all, partnerCodeChangeKeys.all]);

/** "Không phải một đối tượng", with the reason. */
export const useRejectPartnerMergeSuggestionMutation = () =>
  useDecision(rejectPartnerMergeSuggestion, []);
