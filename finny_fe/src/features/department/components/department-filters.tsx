import { DEPARTMENT_SEARCH_MAX_LENGTH, EDepartmentStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Field, FieldLabel, SearchInput, Select, SelectOption } from '@mindra-ui';

import { departmentPageSearchParams } from '../search-params';
import { useDepartmentFilter } from '../use-department-filter';
import styles from './department.module.css';

/** Value of the option that keeps every department: a select has no `null`. */
const ALL = '';

/** The search and the status filter of the tree (FIN-01 Bảng 3.8), as on the company list. */
export const DepartmentFilters = () => {
  const { t } = useTranslation('department');
  const { t: tCommon } = useTranslation('common');
  const [{ q, status }, setFilter] = useDepartmentFilter();

  return (
    <div className={styles.filters}>
      <SearchInput
        className={styles.search}
        label={t('filter.search')}
        maxLength={DEPARTMENT_SEARCH_MAX_LENGTH}
        value={q}
        cutNote={tCommon('input.cut', {
          field: t('filter.searchField'),
          max: DEPARTMENT_SEARCH_MAX_LENGTH,
        })}
        onSearch={(text) => {
          void setFilter({ q: text || null });
        }}
      />
      <Field className={styles.statusFilter}>
        <FieldLabel htmlFor="department-status-filter">{t('column.status')}</FieldLabel>
        <Select
          className={styles.select}
          id="department-status-filter"
          value={status ?? ALL}
          onChange={(event) => {
            void setFilter({ status: departmentPageSearchParams.status.parse(event.target.value) });
          }}
        >
          <SelectOption value={ALL}>{t('filter.allStatuses')}</SelectOption>
          {Object.values(EDepartmentStatus).map((value) => (
            <SelectOption key={value} value={value}>
              {t(`status.${value}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
    </div>
  );
};
