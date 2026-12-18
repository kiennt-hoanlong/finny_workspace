import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { useSessionQuery } from '@/features/auth';
import { PAYROLL_IMPORTS_PATH } from '@/features/journal';
import { buttonVariants, cn } from '@mindra-ui';

import styles from './payroll-import-not-found.module.css';

/** In the page's place when the working company has no such import: the way back to the list. */
export const PayrollImportNotFound = () => {
  const { t } = useTranslation('payrollImport');
  const company = useSessionQuery().data?.activeCompany?.name ?? '';

  return (
    <div className={styles.state}>
      <h1 className={cn(styles.title, 'mindra-text-xl-semibold')}>
        {t('detail.notFound.title', { company })}
      </h1>
      <Link className={buttonVariants({ variant: 'outline' })} to={PAYROLL_IMPORTS_PATH}>
        {t('detail.notFound.back')}
      </Link>
    </div>
  );
};
