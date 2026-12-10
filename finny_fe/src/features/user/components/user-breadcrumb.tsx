import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import { USERS_PATH } from '../config';
import styles from './user.module.css';

interface IUserBreadcrumbProps {
  /** On the list itself its crumb is text, not a link. */
  isList?: boolean;
}

/**
 * Breadcrumb of the user pages (Figma 382:920): "Quản trị" leads to the system overview. On the
 * account page the list crumb is a link, the only way back to the list until the tab bar of the
 * design exists. A phone shows only the way back to "Quản trị" (Figma 736:264762).
 */
export const UserBreadcrumb = ({ isList = false }: IUserBreadcrumbProps) => {
  const { t } = useTranslation('user');

  return (
    <nav aria-label={t('breadcrumb')} className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}>
      <Link className={cn(styles.crumb, styles.back)} to={APP_PATHS.system}>
        {t('admin')}
      </Link>
      {isList ? (
        <span aria-current="page" className={styles.crumb}>
          {t('list.title')}
        </span>
      ) : (
        <Link className={cn(styles.crumb, styles.listCrumb)} to={USERS_PATH}>
          {t('list.title')}
        </Link>
      )}
    </nav>
  );
};
