import { EPayrollRequestStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { Checkbox, cn, Select, SelectOption } from '@mindra-ui';

import styles from './payroll-request.module.css';

import type { IPayrollRequestFilter } from '@finny/shared';

const STATUSES = Object.values(EPayrollRequestStatus);

interface IPayrollRequestFiltersProps {
  filter: IPayrollRequestFilter;
  onChange: (filter: IPayrollRequestFilter) => void;
}

/** "Trạng thái" (every state by default) and "Thiếu tệp" of the requests of a record (Bảng 3.8). */
export const PayrollRequestFilters = ({ filter, onChange }: IPayrollRequestFiltersProps) => {
  const { t } = useTranslation('payrollRequest');
  const label = t('requests.statusFilter');
  return (
    <div className={styles.filters}>
      <Select
        aria-label={label}
        value={filter.status ?? ''}
        onChange={({ target }) =>
          onChange({ ...filter, status: STATUSES.find((status) => status === target.value) })
        }
      >
        <SelectOption value="">
          {t('requests.filterValue', { label, value: t('requests.all') })}
        </SelectOption>
        {STATUSES.map((status) => (
          <SelectOption key={status} value={status}>
            {t('requests.filterValue', { label, value: t(`status.${status}`) })}
          </SelectOption>
        ))}
      </Select>
      <label className={cn(styles.checkboxFilter, 'mindra-text-sm-regular')}>
        <Checkbox
          checked={filter.isMissingFile ?? false}
          onChange={({ target }) =>
            onChange({ ...filter, isMissingFile: target.checked || undefined })
          }
        />
        {t('requests.missingFile')}
      </label>
    </div>
  );
};
