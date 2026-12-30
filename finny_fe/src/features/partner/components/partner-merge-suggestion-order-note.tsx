import { useTranslation } from 'react-i18next';

import { isPartnerMergeSuggestionListOldestFirst } from '../merge-search-params';
import { usePartnerMergeSuggestionListParams } from '../use-partner-merge-suggestion-list';

/** Under the title of the merge suggestions: which end of the list comes first (UC 4.1 step 7). */
export const PartnerMergeSuggestionOrderNote = ({ className }: { className?: string }) => {
  const { t } = useTranslation('partner');
  const [params] = usePartnerMergeSuggestionListParams();
  const isOldestFirst = isPartnerMergeSuggestionListOldestFirst(params);

  return (
    <p className={className}>{t(isOldestFirst ? 'merge.oldestFirst' : 'merge.newestFirst')}</p>
  );
};
