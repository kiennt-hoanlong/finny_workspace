import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useDefaultAccountPageParams, useVoucherTypeFilterQuery } from '../hooks';
import {
  DEFAULT_ACCOUNT_FILTER_ALL,
  DEFAULT_ACCOUNT_LINE_ROLE_FILTERS,
  DEFAULT_ACCOUNT_SCOPE_FILTERS,
  DEFAULT_ACCOUNT_STATUS_FILTERS,
} from '../search-params';
import styles from './default-account.module.css';

import type { ChangeEvent } from 'react';

const isOneOf =
  <T extends string>(choices: readonly T[]) =>
  (value: string): value is T =>
    choices.some((choice) => choice === value);

const isScopeFilter = isOneOf(DEFAULT_ACCOUNT_SCOPE_FILTERS);
const isLineRoleFilter = isOneOf(DEFAULT_ACCOUNT_LINE_ROLE_FILTERS);
const isStatusFilter = isOneOf(DEFAULT_ACCOUNT_STATUS_FILTERS);

/**
 * "Phạm vi", "Loại chứng từ", "Vai trò dòng" and "Trạng thái" (Đang dùng by default) over the list
 * (4.12 bước 1), kept in the URL.
 */
export const DefaultAccountFilters = () => {
  const { t } = useTranslation('defaultAccount');
  const [params, setParams] = useDefaultAccountPageParams();
  const voucherTypes = useVoucherTypeFilterQuery().data ?? [];

  const handleScope = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isScopeFilter(value)) void setParams({ scope: value });
  };
  const handleVoucherType = (event: ChangeEvent<HTMLSelectElement>): void => {
    void setParams({ voucherType: event.target.value });
  };
  const handleLineRole = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isLineRoleFilter(value)) void setParams({ lineRole: value });
  };
  const handleStatus = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isStatusFilter(value)) void setParams({ status: value });
  };

  return (
    <>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="default-account-scope-filter">{t('filter.scope')}</FieldLabel>
        <Select id="default-account-scope-filter" onChange={handleScope} value={params.scope}>
          {DEFAULT_ACCOUNT_SCOPE_FILTERS.map((scope) => (
            <SelectOption key={scope} value={scope}>
              {scope === DEFAULT_ACCOUNT_FILTER_ALL ? t('filter.all') : t(`scope.${scope}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="default-account-voucher-type-filter">
          {t('filter.voucherType')}
        </FieldLabel>
        <Select
          id="default-account-voucher-type-filter"
          onChange={handleVoucherType}
          value={params.voucherType}
        >
          <SelectOption value={DEFAULT_ACCOUNT_FILTER_ALL}>{t('filter.all')}</SelectOption>
          {voucherTypes.map(({ id, name }) => (
            <SelectOption key={id} value={id}>
              {name}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="default-account-line-role-filter">{t('filter.lineRole')}</FieldLabel>
        <Select
          id="default-account-line-role-filter"
          onChange={handleLineRole}
          value={params.lineRole}
        >
          {DEFAULT_ACCOUNT_LINE_ROLE_FILTERS.map((role) => (
            <SelectOption key={role} value={role}>
              {role === DEFAULT_ACCOUNT_FILTER_ALL ? t('filter.all') : t(`lineRole.${role}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="default-account-status-filter">{t('filter.status')}</FieldLabel>
        <Select id="default-account-status-filter" onChange={handleStatus} value={params.status}>
          {DEFAULT_ACCOUNT_STATUS_FILTERS.map((status) => (
            <SelectOption key={status} value={status}>
              {t(`status.${status}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
    </>
  );
};
