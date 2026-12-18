import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import { FISCAL_YEARS_PATH } from '../config';
import styles from './fiscal-year.module.css';

interface IFiscalYearBreadcrumbProps {
  /** The year whose periods are open: "Danh mục › Năm và kỳ › 2027". The list has none. */
  year?: number;
}

/** "Danh mục › Năm và kỳ" (Figma 752:25603) and, on the periods of a year, the year (752:24732). */
export const FiscalYearBreadcrumb = ({ year }: IFiscalYearBreadcrumbProps) => {
  const { t } = useTranslation('fiscalYear');

  return (
    <nav
      aria-label={t('page.breadcrumb')}
      className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
    >
      <Link className={cn(styles.crumb, styles.crumbLink)} to={APP_PATHS.catalogs}>
        {t('page.catalog')}
      </Link>
      {year === undefined ? (
        <span aria-current="page" className={styles.crumb}>
          {t('page.title')}
        </span>
      ) : (
        <Link className={cn(styles.crumb, styles.crumbLink)} to={FISCAL_YEARS_PATH}>
          {t('page.title')}
        </Link>
      )}
      {year === undefined ? null : (
        <span aria-current="page" className={styles.crumb}>
          {year}
        </span>
      )}
    </nav>
  );
};
