import { useTranslation } from 'react-i18next';

import { cn } from '@mindra-ui';

import { formatSalaryMonth } from '../format';
import { PayrollBreadcrumb } from './payroll-breadcrumb';
import { PayrollImportActions } from './payroll-import-actions';
import styles from './payroll-import-header.module.css';
import { PayrollImportSummary } from './payroll-import-summary';

import type { IPayrollImportDetail } from '@finny/shared';
import type { Ref } from 'react';

import type { IPayrollPostOutcome } from '../types';

interface IPayrollImportHeaderProps {
  detail: IPayrollImportDetail;
  /** The heading, which takes the focus when what had it is gone from the page. */
  titleRef: Ref<HTMLHeadingElement>;
  /** "Ghi sổ lần nhập" left drafts behind: what the page is to tell. */
  onHeld: (outcome: IPayrollPostOutcome) => void;
}

/**
 * The top of the page of one import (design 4.16 bước 3): the breadcrumb, "Bảng lương 07/2025 —
 * kết quả nhập" with what can be done to the import at the end of its row, then the file, how
 * many employees it gave and where the import stands.
 */
export const PayrollImportHeader = ({ detail, titleRef, onHeld }: IPayrollImportHeaderProps) => {
  const { t } = useTranslation('payrollImport');
  const month = formatSalaryMonth(detail.salaryMonth);

  return (
    <>
      <PayrollBreadcrumb current={t('detail.crumb', { month })} />
      <header className={styles.header}>
        <h1 ref={titleRef} className={cn(styles.title, 'mindra-text-xl-semibold')} tabIndex={-1}>
          {t('detail.title', { month })}
        </h1>
        <PayrollImportActions onHeld={onHeld} payrollImport={detail} />
      </header>
      <PayrollImportSummary detail={detail} />
    </>
  );
};
