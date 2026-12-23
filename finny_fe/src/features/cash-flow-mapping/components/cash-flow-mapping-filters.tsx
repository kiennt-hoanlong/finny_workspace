import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, SearchInput, Select, SelectOption } from '@mindra-ui';

import { composeRefText } from '../cash-flow-mapping-view';
import { MAPPING_SEARCH_MAX_LENGTH } from '../config';
import { useCashFlowMappingChoicesQuery, useMappingPageParams } from '../hooks';
import { CASH_FLOW_FILTER_ALL, DIRECTION_FILTERS, EXCLUDED_INDICATOR } from '../search-params';
import styles from './cash-flow-mapping.module.css';

import type { ChangeEvent } from 'react';

const isDirectionFilter = (value: string): value is (typeof DIRECTION_FILTERS)[number] =>
  DIRECTION_FILTERS.some((filter) => filter === value);

/** The search and the two filters over the list (4.19 bước 2), kept in the URL. */
export const CashFlowMappingFilters = () => {
  const { t } = useTranslation('cashFlowMapping');
  const [params, setParams] = useMappingPageParams();
  const indicators = useCashFlowMappingChoicesQuery().data?.indicators ?? [];

  const handleDirection = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isDirectionFilter(value)) void setParams({ direction: value, page: null });
  };
  const handleIndicator = (event: ChangeEvent<HTMLSelectElement>): void => {
    void setParams({ indicator: event.target.value, page: null });
  };

  return (
    <div className={styles.filters}>
      <SearchInput
        className={styles.search}
        cutNote={t('error.cut', { field: t('filter.searchField'), max: MAPPING_SEARCH_MAX_LENGTH })}
        label={t('filter.search')}
        maxLength={MAPPING_SEARCH_MAX_LENGTH}
        value={params.q}
        onSearch={(text) => {
          void setParams({ q: text || null, page: null });
        }}
      />
      <Field className={styles.filter}>
        <FieldLabel htmlFor="mapping-direction-filter">{t('filter.direction')}</FieldLabel>
        <Select id="mapping-direction-filter" onChange={handleDirection} value={params.direction}>
          {DIRECTION_FILTERS.map((direction) => (
            <SelectOption key={direction} value={direction}>
              {t(direction === CASH_FLOW_FILTER_ALL ? 'filter.all' : `direction.${direction}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="mapping-indicator-filter">{t('filter.indicator')}</FieldLabel>
        <Select id="mapping-indicator-filter" onChange={handleIndicator} value={params.indicator}>
          <SelectOption value={CASH_FLOW_FILTER_ALL}>{t('filter.all')}</SelectOption>
          {indicators.map((indicator) => (
            <SelectOption key={indicator.id} value={indicator.code}>
              {composeRefText(indicator)}
            </SelectOption>
          ))}
          <SelectOption value={EXCLUDED_INDICATOR}>{t('target.excluded')}</SelectOption>
        </Select>
      </Field>
    </div>
  );
};
