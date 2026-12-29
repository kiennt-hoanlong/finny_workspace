import { EApiErrorCode, EPartnerMergeSuggestionStatus } from '@finny/shared';
import {
  hashKey,
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';

import { hasErrorCode } from '@/lib';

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

import type {
  ICreatePartnerMergeSuggestionResult,
  IPartnerMergeSuggestion,
  IPartnerMergeSuggestionListQuery,
} from '@finny/shared';
import type { QueryKey } from '@tanstack/react-query';

/** "Đề xuất gộp", oldest first. The page shown stays while another status or page is read. */
export const usePartnerMergeSuggestionsQuery = (filter: IPartnerMergeSuggestionListQuery) =>
  useQuery({ ...partnerMergeSuggestionListOptions(filter), placeholderData: keepPreviousData });

/** The N of "Danh sách đề xuất gộp (N)": the suggestions waiting. */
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
 * `data.isExisting` tells a pair that was already waiting (UC 4.9 1d). The lists are read again
 * even without an answer. A partner merged or deleted meanwhile (`PARTNER_MERGED`, `NOT_FOUND`)
 * has both partners and the picker's list read again, so the next choice does not offer it. What a
 * failed one reads again is not waited for: the failure is told at once. `onDone` comes last, even
 * once the page was left (`useUpdatePartnerMutation`).
 */
export const useCreatePartnerMergeSuggestionMutation = (
  onDone?: (created: ICreatePartnerMergeSuggestionResult) => void,
) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createPartnerMergeSuggestion,
    onSuccess: async (created) => {
      const { suggestion } = created;
      queryClient.setQueryData(partnerMergeSuggestionKeys.detail(suggestion.id), suggestion);
      await queryClient.invalidateQueries({ queryKey: partnerMergeSuggestionKeys.lists() });
      onDone?.(created);
    },
    onError: (error, { firstPartnerId, secondPartnerId }) => {
      const isPartnerGone = hasErrorCode(
        error,
        EApiErrorCode.PartnerMerged,
        EApiErrorCode.NotFound,
      );
      const partners = isPartnerGone
        ? [
            partnerKeys.lists(),
            partnerKeys.detail(firstPartnerId),
            partnerKeys.detail(secondPartnerId),
          ]
        : [];
      [partnerMergeSuggestionKeys.lists(), ...partners].forEach((queryKey) => {
        void queryClient.invalidateQueries({ queryKey });
      });
    },
  });
};

/**
 * Confirming and rejecting answer with the suggestion as it stands after, which is cached as it
 * came. Every other suggestion query is marked stale: a merge closes the other suggestions of the
 * partner merged (QT-13.6). After a failed command this one is read again too: someone decided
 * first (`PARTNER_MERGE_SUGGESTION_DECIDED`), or a partner changed since the page was read. That is
 * not waited for: the failure is told at once. `onDone` comes last, even once the page was left
 * (`useUpdatePartnerMutation`).
 */
const useDecision = <TVariables>(
  mutationFn: (variables: TVariables) => Promise<IPartnerMergeSuggestion>,
  alsoTouched: readonly QueryKey[],
  onDone?: (decided: IPartnerMergeSuggestion) => void,
) => {
  const queryClient = useQueryClient();
  const readAgain = async (answeredKey?: QueryKey): Promise<unknown> => {
    const fresh = answeredKey && hashKey(answeredKey);
    return Promise.all([
      queryClient.invalidateQueries({
        queryKey: partnerMergeSuggestionKeys.all,
        predicate: ({ queryHash }) => queryHash !== fresh,
      }),
      ...alsoTouched.map(async (queryKey) => queryClient.invalidateQueries({ queryKey })),
    ]);
  };
  return useMutation({
    mutationFn,
    onSuccess: async (decided) => {
      const queryKey = partnerMergeSuggestionKeys.detail(decided.id);
      // A read that began before the command would put back the suggestion as it was.
      await queryClient.cancelQueries({ queryKey });
      queryClient.setQueryData(queryKey, decided);
      await readAgain(queryKey);
      onDone?.(decided);
    },
    onError: () => {
      void readAgain();
    },
  });
};

/**
 * "Xác nhận gộp". It changes both partners, rejects the other suggestions of the partner merged and
 * its code change waiting (QT-13.3 to QT-13.6). `data.decision` gives the message and the MISA
 * reminder.
 */
export const useConfirmPartnerMergeMutation = (
  onDone?: (decided: IPartnerMergeSuggestion) => void,
) => useDecision(confirmPartnerMerge, [partnerKeys.all, partnerCodeChangeKeys.all], onDone);

/** "Không phải một đối tượng", with the reason. */
export const useRejectPartnerMergeSuggestionMutation = (
  onDone: (decided: IPartnerMergeSuggestion) => void,
) => useDecision(rejectPartnerMergeSuggestion, [], onDone);
