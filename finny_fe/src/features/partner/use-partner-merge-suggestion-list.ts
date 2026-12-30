import { useQueryStates } from 'nuqs';

import { partnerMergeSuggestionListSearchParams } from './merge-search-params';

/**
 * The search, the status filter and the page of the merge suggestions, kept in the URL. The toolbar
 * and the list read it apart; nuqs keeps the two in step.
 */
export const usePartnerMergeSuggestionListParams = () =>
  useQueryStates(partnerMergeSuggestionListSearchParams);
