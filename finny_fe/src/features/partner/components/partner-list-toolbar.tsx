import { useTranslation } from 'react-i18next';

import { Select, SelectOption } from '@mindra-ui';

import {
  PARTNER_FILTER_ALL,
  PARTNER_ROLE_FILTERS,
  PARTNER_STATUS_FILTERS,
  partnerListSearchParams,
} from '../search-params';
import { usePartnerListParams } from '../use-partner-list';
import { PartnerCreatedFilter } from './partner-created-filter';
import styles from './partner-list-toolbar.module.css';
import { PartnerSearchInput } from './partner-search-input';

import type { TPartnerRoleFilter, TPartnerStatusFilter } from '../search-params';

/** Search box and filters above the partner table. Every change goes back to page 1. */
export const PartnerListToolbar = () => {
  const { t } = useTranslation('partner');
  const [{ role, status }, setParams] = usePartnerListParams();

  const allText = t('list.filter.all');
  const getRoleText = (value: TPartnerRoleFilter): string =>
    value === PARTNER_FILTER_ALL ? allText : t(`role.${value}`);
  const getStatusText = (value: TPartnerStatusFilter): string =>
    value === PARTNER_FILTER_ALL ? allText : t(`status.${value}`);

  return (
    <div className={styles.toolbar}>
      <PartnerSearchInput className={styles.search} />
      <Select
        aria-label={t('list.filter.role')}
        className={styles.filter}
        value={role}
        onChange={(event) => {
          const next = partnerListSearchParams.role.parse(event.target.value);
          void setParams({ role: next, page: null });
        }}
      >
        {PARTNER_ROLE_FILTERS.map((value) => (
          <SelectOption key={value} value={value}>
            {t('list.filter.roleValue', { value: getRoleText(value) })}
          </SelectOption>
        ))}
      </Select>
      <Select
        aria-label={t('list.filter.status')}
        className={styles.filter}
        value={status}
        onChange={(event) => {
          const next = partnerListSearchParams.status.parse(event.target.value);
          void setParams({ status: next, page: null });
        }}
      >
        {PARTNER_STATUS_FILTERS.map((value) => (
          <SelectOption key={value} value={value}>
            {t('list.filter.statusValue', { value: getStatusText(value) })}
          </SelectOption>
        ))}
      </Select>
      <PartnerCreatedFilter className={styles.created} />
    </div>
  );
};
