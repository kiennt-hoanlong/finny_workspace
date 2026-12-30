import { useTranslation } from 'react-i18next';

import { CatalogFilterField, EmployeeFilterField } from '@/features/journal';
import { BookMoreFilters } from '@/features/journal-book';

import styles from './account-ledger.module.css';

import type { TSubLedgerFilters } from '../search-params';

/** The boxes of the panel. The partner has a field of its own in the filter row. */
type TMoreFilters = Omit<TSubLedgerFilters, 'partner'>;

interface ISubLedgerMoreFiltersProps {
  filters: TMoreFilters;
  /** Told the box that changed. */
  onChange: (patch: Partial<TMoreFilters>) => void;
}

/**
 * "Bộ lọc khác" of "Sổ chi tiết" (UC 4.7 bước 4; Figma 3424:604294): by employee, department,
 * project, expense item and cash source.
 */
export const SubLedgerMoreFilters = ({ filters, onChange }: ISubLedgerMoreFiltersProps) => {
  const { t } = useTranslation('ledger');
  const { employee, department, project, expenseItem, cashSource } = filters;
  const boxes = [employee, department, project, expenseItem, cashSource];

  return (
    <BookMoreFilters className={styles.more} total={boxes.filter((id) => id !== null).length}>
      <EmployeeFilterField
        label={t('filter.employee')}
        onValueChange={(id) => onChange({ employee: id })}
        value={employee}
      />
      <CatalogFilterField
        catalog="departments"
        label={t('filter.department')}
        onValueChange={(id) => onChange({ department: id })}
        value={department}
      />
      <CatalogFilterField
        catalog="projects"
        label={t('filter.project')}
        onValueChange={(id) => onChange({ project: id })}
        value={project}
      />
      <CatalogFilterField
        catalog="expenseItems"
        label={t('filter.expenseItem')}
        onValueChange={(id) => onChange({ expenseItem: id })}
        value={expenseItem}
      />
      <CatalogFilterField
        catalog="cashSources"
        label={t('filter.cashSource')}
        onValueChange={(id) => onChange({ cashSource: id })}
        value={cashSource}
      />
    </BookMoreFilters>
  );
};
