import { ECompanyStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useCompanyListParams } from '../hooks';
import { companyListSearchParams } from '../search-params';
import styles from './company.module.css';

/** Value of the option that keeps every company: a select has no `null`. */
const ALL = '';

/** "Trạng thái" above the company list (Figma 822:11343, step 1). */
export const CompanyStatusFilter = () => {
  const { t } = useTranslation('company');
  const [{ status }, setParams] = useCompanyListParams();

  return (
    <Field className={styles.statusFilter}>
      <FieldLabel htmlFor="company-status-filter">{t('list.statusFilter')}</FieldLabel>
      <Select
        className={styles.select}
        id="company-status-filter"
        value={status ?? ALL}
        onChange={(event) => {
          void setParams({ status: companyListSearchParams.status.parse(event.target.value) });
        }}
      >
        <SelectOption value={ALL}>{t('list.allStatuses')}</SelectOption>
        {Object.values(ECompanyStatus).map((value) => (
          <SelectOption key={value} value={value}>
            {t(`status.${value}`)}
          </SelectOption>
        ))}
      </Select>
    </Field>
  );
};
