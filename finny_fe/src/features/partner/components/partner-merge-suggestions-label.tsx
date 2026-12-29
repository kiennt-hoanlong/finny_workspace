import { useTranslation } from 'react-i18next';

import { formatVnNumber } from '@mindra-ui';

import { usePartnerMergeSuggestionPendingCountQuery } from '../use-partner-merge-suggestions';

/**
 * The text of the way into the merge suggestions on the partner list: "Danh sách đề xuất gộp (3)",
 * with the suggestions waiting, 0 included (UC 4.1, step 7). While the count loads, or when it
 * fails, the plain "Danh sách đề xuất gộp", which still opens the list. Render it only for a user
 * who may view the partners: the count is read as soon as it mounts.
 */
export const PartnerMergeSuggestionsLabel = () => {
  const { t } = useTranslation('partner');
  const { data: pending } = usePartnerMergeSuggestionPendingCountQuery();

  return pending === undefined
    ? t('merge.entry')
    : t('merge.entryCount', { total: formatVnNumber(pending, 0) });
};
