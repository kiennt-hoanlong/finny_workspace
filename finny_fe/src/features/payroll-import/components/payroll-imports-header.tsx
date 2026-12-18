import { EAuditModule, EPermissionAction } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { CanWrite } from '@/features/access';
import { useSessionQuery } from '@/features/auth';
import { formatPeriodMonth } from '@/features/journal-book';
import { Button, cn } from '@mindra-ui';

import { PayrollBreadcrumb } from './payroll-breadcrumb';
import styles from './payroll-imports-header.module.css';

import type { IAccountingCatchUpRange } from '@finny/shared';

interface IPayrollImportsHeaderProps {
  /** The months the company catches up on; `null` for a company that has none. */
  catchUp: IAccountingCatchUpRange | null;
  /** "Nhập bảng lương". */
  onImport: () => void;
}

/**
 * The top of "Lương nhập bù" (design 4.16 bước 1): the breadcrumb, the title with "Nhập bảng
 * lương" at the end of its row, and the months the company catches up on. The button is for Tạo
 * of FIN-13 at a company in use (UC 4.16 1a), and only where there is a month to take in.
 */
export const PayrollImportsHeader = ({ catchUp, onImport }: IPayrollImportsHeaderProps) => {
  const { t } = useTranslation('payrollImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';
  const subtitle = catchUp
    ? t('list.subtitle', {
        company,
        from: formatPeriodMonth(catchUp.from),
        to: formatPeriodMonth(catchUp.to),
      })
    : t('list.subtitleNoRange', { company });

  return (
    <>
      <PayrollBreadcrumb current={t('list.title')} />
      <header className={styles.header}>
        <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>{t('list.title')}</h1>
        {catchUp ? (
          <CanWrite action={EPermissionAction.Create} module={EAuditModule.Fin13}>
            <Button className={styles.import} onClick={onImport}>
              {t('list.import')}
            </Button>
          </CanWrite>
        ) : null}
      </header>
      <p className={cn(styles.subtitle, 'mindra-text-sm-regular')}>{subtitle}</p>
    </>
  );
};
