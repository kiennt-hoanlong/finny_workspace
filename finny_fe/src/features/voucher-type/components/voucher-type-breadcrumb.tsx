import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import { VOUCHER_TYPES_PATH } from '../config';
import styles from './voucher-type.module.css';

/** "Danh mục › Loại chứng từ", and "› PC" on a detail (Figma 753:28606, 673:155700). */
export const VoucherTypeBreadcrumb = ({ current }: { current?: string }) => {
  const { t } = useTranslation('voucherType');

  return (
    <nav
      aria-label={t('page.breadcrumb')}
      className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
    >
      <Link className={cn(styles.crumb, styles.crumbLink)} to={APP_PATHS.catalogs}>
        {t('page.catalog')}
      </Link>
      {current === undefined ? (
        <span aria-current="page" className={styles.crumb}>
          {t('page.title')}
        </span>
      ) : (
        <>
          <Link className={cn(styles.crumb, styles.crumbLink)} to={VOUCHER_TYPES_PATH}>
            {t('page.title')}
          </Link>
          <span aria-current="page" className={styles.crumb}>
            {current}
          </span>
        </>
      )}
    </nav>
  );
};
