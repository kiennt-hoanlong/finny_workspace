import { useTranslation } from 'react-i18next';

import { Button } from '@mindra-ui';

import {
  PARTNER_FILTER_ALL,
  PARTNER_FILTERS_CLEARED,
  PARTNER_INTERNAL_FILTERS,
  PARTNER_ROLE_FILTERS,
  PARTNER_SOURCE_FILTERS,
  PARTNER_STATUS_FILTERS,
} from '../search-params';
import { usePartnerCreatedDays } from '../use-partner-created-days';
import { usePartnerListParams } from '../use-partner-list';
import { PartnerCreatedFilter } from './partner-created-filter';
import { PartnerGroupFilter, PartnerGroupFilterFailure } from './partner-group-filter';
import styles from './partner-list-toolbar.module.css';
import { PartnerSearchInput } from './partner-search-input';
import { PartnerSelectFilter } from './partner-select-filter';

import type { TPartnerListParams } from '../search-params';

/**
 * Search box and filters above the partner table (UC 4.1 steps 3 and 4). The filters are always in
 * view, right under the search box, with no button to open them. "Xóa bộ lọc" puts every one of them
 * back to its default and keeps the search. Every change goes back to page 1.
 */
export const PartnerListToolbar = () => {
  const { t } = useTranslation('partner');
  const [{ role, status, source, internal }, setParams] = usePartnerListParams();
  const createdDays = usePartnerCreatedDays();
  const allText = t('list.filter.all');

  const choose = (filter: Partial<TPartnerListParams>): void => {
    void setParams({ ...filter, page: null });
  };
  const handleClearFilters = (): void => {
    createdDays.dropDrafts();
    void setParams(PARTNER_FILTERS_CLEARED);
  };

  return (
    <div className={styles.toolbar}>
      <div className={styles.searchRow}>
        <PartnerSearchInput className={styles.search} />
        <Button onClick={handleClearFilters} variant="ghost">
          {t('list.clearFilters')}
        </Button>
      </div>
      <div className={styles.filters}>
        <PartnerSelectFilter
          choices={PARTNER_ROLE_FILTERS}
          getText={(choice) => (choice === PARTNER_FILTER_ALL ? allText : t(`role.${choice}`))}
          label={t('list.filter.role')}
          onChoose={(choice) => choose({ role: choice })}
          value={role}
        />
        <PartnerSelectFilter
          choices={PARTNER_STATUS_FILTERS}
          getText={(choice) => (choice === PARTNER_FILTER_ALL ? allText : t(`status.${choice}`))}
          label={t('list.filter.status')}
          onChoose={(choice) => choose({ status: choice })}
          value={status}
        />
        <PartnerSelectFilter
          choices={PARTNER_SOURCE_FILTERS}
          getText={(choice) => (choice === PARTNER_FILTER_ALL ? allText : t(`source.${choice}`))}
          label={t('list.filter.source')}
          onChoose={(choice) => choose({ source: choice })}
          value={source}
        />
        <PartnerSelectFilter
          choices={PARTNER_INTERNAL_FILTERS}
          label={t('list.filter.internal')}
          onChoose={(choice) => choose({ internal: choice })}
          value={internal}
          getText={(choice) =>
            choice === PARTNER_FILTER_ALL ? allText : t(`list.filter.internalChoice.${choice}`)
          }
        />
        <PartnerGroupFilter />
        <PartnerCreatedFilter days={createdDays} />
      </div>
      <PartnerGroupFilterFailure />
    </div>
  );
};
