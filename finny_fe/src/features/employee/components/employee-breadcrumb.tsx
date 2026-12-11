import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import styles from './employee.module.css';

/** "Quản trị › Nhân viên" (Figma 739:101223), or "Quản trị › Đề nghị chờ tôi duyệt". */
export const EmployeeBreadcrumb = ({ current }: { current: string }) => {
  const { t } = useTranslation('employee');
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
