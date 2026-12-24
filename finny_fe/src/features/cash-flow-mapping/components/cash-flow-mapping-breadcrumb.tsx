import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import styles from './cash-flow-mapping.module.css';

/** "Danh mục › Nối lưu chuyển tiền" (Figma 757:32430). */
export const CashFlowMappingBreadcrumb = () => {
  const { t } = useTranslation('cashFlowMapping');

  return (
    <nav
      aria-label={t('page.breadcrumb')}
      className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
    >
      <Link className={cn(styles.crumb, styles.crumbLink)} to={APP_PATHS.catalogs}>
        {t('page.catalog')}
      </Link>
      <span aria-current="page" className={styles.crumb}>
        {t('page.current')}
      </span>
    </nav>
  );
};
