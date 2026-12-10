import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import styles from './department.module.css';

/** Breadcrumb of the department page (Figma 736:295173): "Quản trị" leads to the overview. */
export const DepartmentBreadcrumb = () => {
  const { t } = useTranslation('department');

  return (
    <nav aria-label={t('breadcrumb')} className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}>
      <Link className={cn(styles.crumb, styles.back)} to={APP_PATHS.system}>
        {t('admin')}
      </Link>
      <span aria-current="page" className={styles.crumb}>
        {t('page.title')}
      </span>
    </nav>
  );
};
