import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { payrollImportPath } from '@/features/journal';
import { formatVnDateTime } from '@/lib';
import { cn, formatVnNumber } from '@mindra-ui';

import { formatSalaryMonth } from '../format';
import styles from './payroll-import-cards.module.css';
import { PayrollImportStatusBadge } from './payroll-import-status-badge';

import type { IPayrollImport } from '@finny/shared';

interface IPayrollImportCardsProps {
  imports: IPayrollImport[];
  className?: string;
}

/**
 * "Các lần nhập" on a phone, which design 4.16 does not draw: one item an import, with what the
 * columns of the grid hold in two lines and the status at the right. An item opens its import.
 */
export const PayrollImportCards = ({ imports, className }: IPayrollImportCardsProps) => {
  const { t } = useTranslation('payrollImport');

  return (
    <ul className={cn(styles.list, className)}>
      {imports.map((item) => {
        const summary = [
          item.fileName,
          item.createdBy.name,
          formatVnDateTime(new Date(item.createdAt)),
          t('list.employeeCount', {
            count: item.employeeCount,
            total: formatVnNumber(item.employeeCount, 0),
          }),
        ].join(' · ');
        return (
          <li key={item.id}>
            <Link className={styles.item} to={payrollImportPath(item.id)}>
              <span className={styles.text}>
                <span className={cn(styles.title, 'mindra-text-sm-medium')}>
                  {t('list.payrollOf', { month: formatSalaryMonth(item.salaryMonth) })}
                </span>
                <span className={cn(styles.summary, 'mindra-text-xs-regular')}>{summary}</span>
              </span>
              <PayrollImportStatusBadge status={item.status} />
            </Link>
          </li>
        );
      })}
    </ul>
  );
};
