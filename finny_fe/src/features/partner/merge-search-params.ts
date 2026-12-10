import { EPartnerMergeSuggestionStatus } from '@finny/shared';
import { parseAsInteger, parseAsStringLiteral } from 'nuqs';

import { PARTNER_FILTER_ALL, PARTNER_LIST_PAGE_SIZE } from './search-params';

import type { IPartnerMergeSuggestionListQuery } from '@finny/shared';
import type { inferParserType } from 'nuqs';

/** "Tất cả" first, as on the partner list, then the statuses in the order they come about. */
export const PARTNER_MERGE_SUGGESTION_STATUS_FILTERS = [
  PARTNER_FILTER_ALL,
  ...Object.values(EPartnerMergeSuggestionStatus),
] as const;

export type TPartnerMergeSuggestionStatusFilter =
  (typeof PARTNER_MERGE_SUGGESTION_STATUS_FILTERS)[number];

/**
 * URL state of the merge suggestions (design 4.9, step 1). The list opens on the suggestions
 * waiting, which the URL leaves out; "every status" needs its own value for that reason.
 */
export const partnerMergeSuggestionListSearchParams = {
  status: parseAsStringLiteral(PARTNER_MERGE_SUGGESTION_STATUS_FILTERS).withDefault(
    EPartnerMergeSuggestionStatus.Pending,
  ),
  page: parseAsInteger.withDefault(1),
};

export type TPartnerMergeSuggestionListParams = inferParserType<
  typeof partnerMergeSuggestionListSearchParams
>;

/** Whether the list shows something other than the suggestions waiting. */
export const isPartnerMergeSuggestionListFiltered = ({
  status,
}: Pick<TPartnerMergeSuggestionListParams, 'status'>): boolean =>
  status !== EPartnerMergeSuggestionStatus.Pending;

/**
 * What `GET /partner-merge-suggestions` is asked for the list the URL describes, 50 to a page as
 * the partner list. `getPartnerMergeSuggestions` keeps a page edited by hand inside what the
 * backend accepts.
 */
export const toPartnerMergeSuggestionListQuery = ({
  page,
  status,
}: TPartnerMergeSuggestionListParams): IPartnerMergeSuggestionListQuery => ({
  page,
  limit: PARTNER_LIST_PAGE_SIZE,
  status: status === PARTNER_FILTER_ALL ? undefined : status,
});
