import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useApprovalPageParams } from '../hooks';
import { APPROVAL_FILTER_ALL, APPROVAL_STATUS_FILTERS } from '../search-params';
import styles from './approval.module.css';

import type { ChangeEvent } from 'react';

interface IApprovalFiltersProps {
  companies: { id: string; name: string }[];
}

const isStatusFilter = (value: string): value is (typeof APPROVAL_STATUS_FILTERS)[number] =>
  (APPROVAL_STATUS_FILTERS as readonly string[]).includes(value);

/** "Công ty" and "Trạng thái" over the list (Figma 739:22734), kept in the URL. */
export const ApprovalFilters = ({ companies }: IApprovalFiltersProps) => {
  const { t } = useTranslation('approval');
  const [params, setParams] = useApprovalPageParams();

  const handleStatus = (event: ChangeEvent<HTMLSelectElement>): void => {
    const { value } = event.target;
    if (isStatusFilter(value)) void setParams({ status: value });
  };

  return (
    <div className={styles.filters}>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="approval-company">{t('filter.company')}</FieldLabel>
        <Select
          id="approval-company"
          value={params.company}
          onChange={(event) => {
            void setParams({ company: event.target.value });
          }}
        >
          <SelectOption value={APPROVAL_FILTER_ALL}>{t('filter.all')}</SelectOption>
          {companies.map(({ id, name }) => (
            <SelectOption key={id} value={id}>
              {name}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={styles.filter}>
        <FieldLabel htmlFor="approval-status">{t('filter.status')}</FieldLabel>
        <Select id="approval-status" onChange={handleStatus} value={params.status}>
          {APPROVAL_STATUS_FILTERS.map((status) => (
            <SelectOption key={status} value={status}>
              {status === APPROVAL_FILTER_ALL ? t('filter.all') : t(`status.${status}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
    </div>
  );
};
