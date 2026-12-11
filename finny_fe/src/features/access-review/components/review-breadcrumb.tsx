import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import styles from './access-review.module.css';

/**
 * "Quản trị › <trang>" (Figma 736:300616, 736:309190): "Quản trị" leads to the system overview. A
 * phone shows only the way back (Figma 736:301024).
 */
export const ReviewBreadcrumb = ({ current }: { current: string }) => {
  const { t } = useTranslation('accessReview');

  return (
    <nav aria-label={t('breadcrumb')} className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}>
      <Link className={cn(styles.crumb, styles.back)} to={APP_PATHS.system}>
        {t('admin')}
      </Link>
      <span aria-current="page" className={styles.crumb}>
        {current}
      </span>
    </nav>
  );
};
