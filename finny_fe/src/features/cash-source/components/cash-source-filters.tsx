import { useTranslation } from 'react-i18next';

import { Checkbox, cn, Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useCashSourcePageParams } from '../hooks';
import {
  CASH_SOURCE_FILTER_ALL,
  CASH_SOURCE_KIND_FILTERS,
  CASH_SOURCE_STATUS_FILTERS,
} from '../search-params';
import styles from './cash-source.module.css';

import type { ChangeEvent } from 'react';

const isKindFilter = (value: string): value is (typeof CASH_SOURCE_KIND_FILTERS)[number] =>
  (CASH_SOURCE_KIND_FILTERS as readonly string[]).includes(value);

const isStatusFilter = (value: string): value is (typeof CASH_SOURCE_STATUS_FILTERS)[number] =>
  (CASH_SOURCE_STATUS_FILTERS as readonly string[]).includes(value);

/**
 * "Loại nguồn", "Trạng thái" (Ngừng dùng hidden by default) and "Thiếu tệp" over the list
 * (UC 4.16 bước 1, issue #24 phần 3), kept in the URL.
 */
export const CashSourceFilters = () => {
  const { t } = useTranslation('cashSource');
  const [params, setParams] = useCashSourcePageParams();

  const handleKind = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isKindFilter(value)) void setParams({ kind: value, page: null });
  };
  const handleStatus = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isStatusFilter(value)) void setParams({ status: value, page: null });
  };

  return (
    <div className={styles.filters}>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="cash-source-kind-filter">{t('filter.kind')}</FieldLabel>
        <Select id="cash-source-kind-filter" onChange={handleKind} value={params.kind}>
          {CASH_SOURCE_KIND_FILTERS.map((kind) => (
            <SelectOption key={kind} value={kind}>
              {kind === CASH_SOURCE_FILTER_ALL ? t('filter.allKinds') : t(`kind.${kind}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="cash-source-status-filter">{t('filter.status')}</FieldLabel>
        <Select id="cash-source-status-filter" onChange={handleStatus} value={params.status}>
          {CASH_SOURCE_STATUS_FILTERS.map((status) => (
            <SelectOption key={status} value={status}>
              {status === CASH_SOURCE_FILTER_ALL ? t('filter.notInactive') : t(`status.${status}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <label className={cn(styles.checkboxFilter, 'mindra-text-sm-regular')}>
        <Checkbox
          checked={params.missingFile}
          onChange={(event) => {
            void setParams({ missingFile: event.target.checked || null, page: null });
          }}
        />
        {t('filter.missingFile')}
      </label>
    </div>
  );
};
