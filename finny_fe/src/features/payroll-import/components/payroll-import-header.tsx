import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatSalaryMonth } from '../format';
import { PayrollBreadcrumb } from './payroll-breadcrumb';
import { PayrollImportActions } from './payroll-import-actions';
import styles from './payroll-import-header.module.css';
import { PayrollImportSummary } from './payroll-import-summary';

import type { IPayrollImportDetail } from '@finny/shared';

/**
 * The top of the page of one import (design 4.16 bước 4): the breadcrumb, "Bảng lương 09/2026 —
 * kết quả nhập" with what can be done to the import at the end of its row, then the file, how
 * many employees it gave and where the import stands.
 */
export const PayrollImportHeader = ({ detail }: { detail: IPayrollImportDetail }) => {
  const { t } = useTranslation('payrollImport');
  const month = formatSalaryMonth(detail.salaryMonth);

  return (
    <>
      <PayrollBreadcrumb current={t('detail.crumb', { month })} />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>
          {t('detail.title', { month })}
        </h1>
        <PayrollImportActions payrollImport={detail} />
      </header>
      <PayrollImportSummary detail={detail} />
    </>
  );
};
