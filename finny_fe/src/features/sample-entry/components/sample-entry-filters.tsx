import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useSampleEntryFilterChoices, useSampleEntryPageParams } from '../hooks';
import { composeRefText } from '../sample-entry-view';
import {
  SAMPLE_ENTRY_FILTER_ALL,
  SAMPLE_ENTRY_ORIGIN_FILTERS,
  SAMPLE_ENTRY_STATUS_FILTERS,
} from '../search-params';
import { SampleEntrySearchInput } from './sample-entry-search-input';
import styles from './sample-entry.module.css';

import type { ISampleEntryRef } from '@finny/shared';
import type { ChangeEvent } from 'react';

const isOriginFilter = (value: string): value is (typeof SAMPLE_ENTRY_ORIGIN_FILTERS)[number] =>
  (SAMPLE_ENTRY_ORIGIN_FILTERS as readonly string[]).includes(value);

const isStatusFilter = (value: string): value is (typeof SAMPLE_ENTRY_STATUS_FILTERS)[number] =>
  (SAMPLE_ENTRY_STATUS_FILTERS as readonly string[]).includes(value);

interface ICatalogFilterProps {
  id: string;
  label: string;
  value: string;
  rows: ISampleEntryRef[];
  onChange: (value: string) => void;
}

/** A filter on a catalogue the entry points to: "Tất cả", then each row by code. */
const CatalogFilter = ({ id, label, value, rows, onChange }: ICatalogFilterProps) => {
  const { t } = useTranslation('sampleEntry');
  return (
    <Field className={styles.filter}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select id={id} onChange={(event) => onChange(event.target.value)} value={value}>
        <SelectOption value={SAMPLE_ENTRY_FILTER_ALL}>{t('filter.all')}</SelectOption>
        {rows.map((row) => (
          <SelectOption key={row.id} value={row.id}>
            {composeRefText(row)}
          </SelectOption>
        ))}
      </Select>
    </Field>
  );
};

/**
 * The search and the four filters over the list (4.11 bước 1): voucher type, expense item, origin
 * and status, Đang dùng by default, the others "Tất cả". Kept in the URL; a change starts at page 1.
 */
export const SampleEntryFilters = () => {
  const { t } = useTranslation('sampleEntry');
  const [params, setParams] = useSampleEntryPageParams();
  const { voucherTypes, expenseItems } = useSampleEntryFilterChoices();

  const handleOrigin = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isOriginFilter(value)) void setParams({ origin: value, page: null });
  };
  const handleStatus = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isStatusFilter(value)) void setParams({ status: value, page: null });
  };

  return (
    <div className={styles.filters}>
      <SampleEntrySearchInput className={styles.search} />
      <CatalogFilter
        id="sample-entry-voucher-type-filter"
        label={t('filter.voucherType')}
        rows={voucherTypes}
        value={params.voucherType}
        onChange={(value) => {
          void setParams({ voucherType: value, page: null });
        }}
      />
      <CatalogFilter
        id="sample-entry-expense-item-filter"
        label={t('filter.expenseItem')}
        rows={expenseItems}
        value={params.expenseItem}
        onChange={(value) => {
          void setParams({ expenseItem: value, page: null });
        }}
      />
      <Field className={styles.filter}>
        <FieldLabel htmlFor="sample-entry-origin-filter">{t('filter.origin')}</FieldLabel>
        <Select id="sample-entry-origin-filter" onChange={handleOrigin} value={params.origin}>
          {SAMPLE_ENTRY_ORIGIN_FILTERS.map((origin) => (
            <SelectOption key={origin} value={origin}>
              {t(`origin.${origin}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="sample-entry-status-filter">{t('filter.status')}</FieldLabel>
        <Select id="sample-entry-status-filter" onChange={handleStatus} value={params.status}>
          {SAMPLE_ENTRY_STATUS_FILTERS.map((status) => (
            <SelectOption key={status} value={status}>
              {t(`status.${status}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
    </div>
  );
};
