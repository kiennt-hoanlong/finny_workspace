import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ACCOUNTING_PATH } from '@/features/journal';
import { cn } from '@mindra-ui';

import styles from './payroll-breadcrumb.module.css';

/**
 * Breadcrumb of the payroll import pages (design 4.16): "Kế toán", the way back, then the page,
 * "Lương nhập bù" or "Bảng lương 09/2026". A phone shows only the way back.
 */
export const PayrollBreadcrumb = ({ current }: { current: string }) => {
  const { t } = useTranslation(['payrollImport', 'journal']);

  return (
    <nav
      aria-label={t('payrollImport:breadcrumb')}
      className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
    >
      <Link className={cn(styles.crumb, styles.link)} to={ACCOUNTING_PATH}>
        {t('journal:overview.title')}
      </Link>
      <span aria-current="page" className={cn(styles.crumb, styles.current)}>
        {current}
      </span>
    </nav>
  );
};
