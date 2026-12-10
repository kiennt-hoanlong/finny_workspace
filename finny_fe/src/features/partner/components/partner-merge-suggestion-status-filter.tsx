import { useId } from 'react';

import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import {
  PARTNER_MERGE_SUGGESTION_STATUS_FILTERS,
  partnerMergeSuggestionListSearchParams,
} from '../merge-search-params';
import { PARTNER_FILTER_ALL } from '../search-params';
import { usePartnerMergeSuggestionListParams } from '../use-partner-merge-suggestion-list';
import styles from './partner-merge-suggestion-status-filter.module.css';

import type { TPartnerMergeSuggestionStatusFilter } from '../merge-search-params';

/**
 * "Trạng thái" above the merge suggestions (design 4.9, step 1), its label above the box rather
 * than inside it as on the partner list. A change goes back to page 1. It stays out of the result
 * card, so it works while the list loads, fails or is empty.
 */
export const PartnerMergeSuggestionStatusFilter = () => {
  const { t } = useTranslation('partner');
  const id = useId();
  const [{ status }, setParams] = usePartnerMergeSuggestionListParams();

  const getText = (value: TPartnerMergeSuggestionStatusFilter): string =>
    value === PARTNER_FILTER_ALL ? t('list.filter.all') : t(`merge.status.${value}`);

  return (
    <Field className={styles.filter}>
      <FieldLabel htmlFor={id}>{t('list.filter.status')}</FieldLabel>
      <Select
        className={styles.select}
        id={id}
        value={status}
        onChange={(event) => {
          const next = partnerMergeSuggestionListSearchParams.status.parse(event.target.value);
          void setParams({ status: next, page: null });
        }}
      >
        {PARTNER_MERGE_SUGGESTION_STATUS_FILTERS.map((value) => (
          <SelectOption key={value} value={value}>
            {getText(value)}
          </SelectOption>
        ))}
      </Select>
    </Field>
  );
};
