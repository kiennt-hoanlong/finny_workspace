import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import styles from './project.module.css';

/** "Danh mục › Dự án", then the project open on its page (Figma 681:59966, 1481:76484). */
export const ProjectBreadcrumb = ({ projectCode }: { projectCode?: string }) => {
  const { t } = useTranslation('project');

  return (
    <nav
      aria-label={t('page.breadcrumb')}
      className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
    >
      <Link className={cn(styles.crumb, styles.crumbLink)} to={APP_PATHS.catalogs}>
        {t('page.catalog')}
      </Link>
      {projectCode ? (
        <>
          <Link className={cn(styles.crumb, styles.crumbLink)} to={APP_PATHS.projects}>
            {t('page.title')}
          </Link>
          <span aria-current="page" className={styles.crumb}>
            {projectCode}
          </span>
        </>
      ) : (
        <span aria-current="page" className={styles.crumb}>
          {t('page.title')}
        </span>
      )}
    </nav>
  );
};
