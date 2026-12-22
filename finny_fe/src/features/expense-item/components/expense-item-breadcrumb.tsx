import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { APP_PATHS } from '@/constants';
import { cn } from '@mindra-ui';

import styles from './expense-item.module.css';

/** "Danh mục › Hạng mục chi phí", then the item open on its page. */
export const ExpenseItemBreadcrumb = ({ itemCode }: { itemCode?: string }) => {
  const { t } = useTranslation('expenseItem');

  return (
    <nav
      aria-label={t('page.breadcrumb')}
      className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
    >
      <Link className={cn(styles.crumb, styles.crumbLink)} to={APP_PATHS.catalogs}>
        {t('page.catalog')}
      </Link>
      {itemCode ? (
        <>
          <Link className={cn(styles.crumb, styles.crumbLink)} to={APP_PATHS.expenseItems}>
            {t('page.title')}
          </Link>
          <span aria-current="page" className={styles.crumb}>
            {itemCode}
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
