import { EPartnerMergeSuggestionStatus } from '@finny/shared';
import { parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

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
  q: parseAsString.withDefault(''),
  status: parseAsStringLiteral(PARTNER_MERGE_SUGGESTION_STATUS_FILTERS).withDefault(
    EPartnerMergeSuggestionStatus.Pending,
  ),
  page: parseAsInteger.withDefault(1),
};

export type TPartnerMergeSuggestionListParams = inferParserType<
  typeof partnerMergeSuggestionListSearchParams
>;

/** Whether the list shows something other than every suggestion waiting: a search, a status. */
export const isPartnerMergeSuggestionListFiltered = ({
  q,
  status,
}: Pick<TPartnerMergeSuggestionListParams, 'q' | 'status'>): boolean =>
  q !== '' || status !== EPartnerMergeSuggestionStatus.Pending;

/** UC 4.1 step 7: those waiting come oldest first, any other list newest first. */
export const isPartnerMergeSuggestionListOldestFirst = ({
  status,
}: Pick<TPartnerMergeSuggestionListParams, 'status'>): boolean =>
  status === EPartnerMergeSuggestionStatus.Pending;

/**
 * What `GET /partner-merge-suggestions` is asked for the list the URL describes, 50 to a page as
 * the partner list. `getPartnerMergeSuggestions` keeps a page edited by hand inside what the
 * backend accepts.
 */
export const toPartnerMergeSuggestionListQuery = ({
  q,
  page,
  status,
}: TPartnerMergeSuggestionListParams): IPartnerMergeSuggestionListQuery => ({
  q: q || undefined,
  page,
  limit: PARTNER_LIST_PAGE_SIZE,
  status: status === PARTNER_FILTER_ALL ? undefined : status,
});
