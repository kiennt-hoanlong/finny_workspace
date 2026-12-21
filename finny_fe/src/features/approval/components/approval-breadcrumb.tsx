import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import styles from './approval.module.css';

/** "Quản trị › Xác nhận của Tổng giám đốc" (Figma 736:321965). */
export const ApprovalBreadcrumb = () => {
  const { t } = useTranslation('approval');

  return (
    <nav
      aria-label={t('page.breadcrumb')}
      className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
    >
      <Link className={cn(styles.crumb, styles.crumbLink)} to={APP_PATHS.system}>
        {t('page.admin')}
      </Link>
      <span aria-current="page" className={styles.crumb}>
        {t('page.title')}
      </span>
    </nav>
  );
};
