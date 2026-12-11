import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import styles from './company.module.css';

/** Breadcrumb of the company pages (Figma 739:96211): "Quản trị" leads to the system overview. */
export const CompanyBreadcrumb = () => {
  const { t } = useTranslation('company');

  return (
    <nav aria-label={t('breadcrumb')} className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}>
      <Link className={cn(styles.crumb, styles.back)} to={APP_PATHS.system}>
        {t('admin')}
      </Link>
      <span className={styles.crumb}>{t('list.title')}</span>
    </nav>
  );
};
