import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import styles from './notice.module.css';

/** "Quản trị › Kết nối › Thông báo đã gửi": "Quản trị" leads to the system overview. */
export const NoticeBreadcrumb = () => {
  const { t } = useTranslation('notice');

  return (
    <nav aria-label={t('breadcrumb')} className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}>
      <Link className={cn(styles.crumb, styles.back)} to={APP_PATHS.system}>
        {t('admin')}
      </Link>
      <span className={styles.crumb}>{t('section')}</span>
      <span aria-current="page" className={styles.crumb}>
        {t('title')}
      </span>
    </nav>
  );
};
