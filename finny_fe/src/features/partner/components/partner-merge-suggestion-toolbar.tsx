import { useTranslation } from 'react-i18next';

import { usePartnerMergeSuggestionListParams } from '../use-partner-merge-suggestion-list';
import { PartnerMergeSuggestionStatusFilter } from './partner-merge-suggestion-status-filter';
import styles from './partner-merge-suggestion-toolbar.module.css';
import { PartnerSearchBox } from './partner-search-box';

/**
 * Search box and status filter above the merge suggestions (UC 4.1 step 7): the code or the name of
 * either partner of a pair.
 */
export const PartnerMergeSuggestionToolbar = () => {
  const { t } = useTranslation('partner');
  const [{ q }, setParams] = usePartnerMergeSuggestionListParams();

  return (
    <div className={styles.toolbar}>
      <PartnerSearchBox
        className={styles.search}
        label={t('merge.list.search')}
        onSearch={setParams}
        q={q}
      />
      <PartnerMergeSuggestionStatusFilter />
    </div>
  );
};
