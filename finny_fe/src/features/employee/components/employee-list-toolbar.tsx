import { EEmployeeStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, Field, FieldLabel, Select, SelectOption } from '@mindra-ui';

import { useEmployeeFormOptionsQuery, useEmployeeListParams } from '../hooks';
import { EMPLOYEE_STATUS_ALL, employeeListSearchParams } from '../search-params';
import { EmployeeFlagFilters } from './employee-flag-filters';
import { EmployeeSearchInput } from './employee-search-input';
import styles from './employee.module.css';

/** Value of the option that keeps every department: a select has no `null`. */
const ALL = '';

/**
 * Search, "Phòng ban", "Trạng thái" (Figma 739:101223) and the three yes-or-no filters of Bảng 3.8
 * above the list. Every change goes back to page 1.
 */
export const EmployeeListToolbar = () => {
  const { t } = useTranslation('employee');
  const [{ departmentId, status }, setParams] = useEmployeeListParams();
  const { data: options } = useEmployeeFormOptionsQuery();

  return (
    <div className={styles.toolbar}>
      <EmployeeSearchInput className={styles.search} />
      <Field className={styles.filterField}>
        <FieldLabel htmlFor="employee-department-filter">{t('filter.department')}</FieldLabel>
        <Select
          className={styles.filter}
          id="employee-department-filter"
          value={departmentId ?? ALL}
          onChange={(event) => {
            void setParams({ departmentId: event.target.value || null, page: null });
          }}
        >
          <SelectOption value={ALL}>{t('filter.all')}</SelectOption>
          {options?.departments.map(({ id, code, name }) => (
            <SelectOption key={id} value={id}>
              {t('format.codedName', { code, name })}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <Field className={cn(styles.filterField, styles.statusField)}>
        <FieldLabel htmlFor="employee-status-filter">{t('filter.status')}</FieldLabel>
        <Select
          className={styles.filter}
          id="employee-status-filter"
          value={status}
          onChange={(event) => {
            void setParams({
              status: employeeListSearchParams.status.parse(event.target.value),
              page: null,
            });
          }}
        >
          {[...Object.values(EEmployeeStatus), EMPLOYEE_STATUS_ALL].map((value) => (
            <SelectOption key={value} value={value}>
              {t(`status.${value}`)}
            </SelectOption>
          ))}
        </Select>
      </Field>
      <EmployeeFlagFilters />
    </div>
  );
};
