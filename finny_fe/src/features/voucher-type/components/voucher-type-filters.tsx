import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useVoucherTypePageParams } from '../hooks';
import {
  VOUCHER_TYPE_MODULE_ALL,
  VOUCHER_TYPE_MODULE_FILTERS,
  VOUCHER_TYPE_STATUS_FILTERS,
} from '../search-params';
import { useModuleLabel } from '../use-voucher-type-labels';
import { VoucherTypeSearchInput } from './voucher-type-search-input';
import styles from './voucher-type.module.css';

import type { ChangeEvent } from 'react';

const isModuleFilter = (value: string): value is (typeof VOUCHER_TYPE_MODULE_FILTERS)[number] =>
  VOUCHER_TYPE_MODULE_FILTERS.some((module) => module === value);

const isStatusFilter = (value: string): value is (typeof VOUCHER_TYPE_STATUS_FILTERS)[number] =>
  VOUCHER_TYPE_STATUS_FILTERS.some((status) => status === value);

/**
 * Search, "Phân hệ" (the FIN-01 catalogue only) and "Trạng thái" (Đang dùng by default) over the
 * list (4.10 bước 1, kiểm thêm 2; Figma 753:28606), kept in the URL.
 */
export const VoucherTypeFilters = () => {
  const { t } = useTranslation('voucherType');
  const moduleLabel = useModuleLabel();
  const [params, setParams] = useVoucherTypePageParams();

  const handleModule = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isModuleFilter(value)) void setParams({ module: value });
  };
  const handleStatus = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isStatusFilter(value)) void setParams({ status: value });
  };

  return (
    <>
      <VoucherTypeSearchInput className={styles.search} />
      <Field className={styles.filter}>
        <FieldLabel htmlFor="voucher-type-module-filter">{t('filter.module')}</FieldLabel>
        <Select id="voucher-type-module-filter" onChange={handleModule} value={params.module}>
          {VOUCHER_TYPE_MODULE_FILTERS.map((module) => (
            <SelectOption key={module} value={module}>
              {module === VOUCHER_TYPE_MODULE_ALL ? t('filter.all') : moduleLabel(module)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="voucher-type-status-filter">{t('filter.status')}</FieldLabel>
        <Select id="voucher-type-status-filter" onChange={handleStatus} value={params.status}>
          {VOUCHER_TYPE_STATUS_FILTERS.map((status) => (
            <SelectOption key={status} value={status}>
              {t(`status.${status}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
    </>
  );
};
