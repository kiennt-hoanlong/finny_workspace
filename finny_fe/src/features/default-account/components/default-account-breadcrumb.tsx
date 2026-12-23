import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import styles from './default-account.module.css';

/** "Danh mục › Tài khoản ngầm định" (Figma 383:1013). */
export const DefaultAccountBreadcrumb = () => {
  const { t } = useTranslation('defaultAccount');

  return (
    <nav
      aria-label={t('page.breadcrumb')}
      className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
    >
      <Link className={cn(styles.crumb, styles.crumbLink)} to={APP_PATHS.catalogs}>
        {t('page.catalog')}
      </Link>
      <span aria-current="page" className={styles.crumb}>
        {t('page.title')}
      </span>
    </nav>
  );
};
