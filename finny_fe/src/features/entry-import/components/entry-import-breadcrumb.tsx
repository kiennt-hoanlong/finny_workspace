import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { ACCOUNTING_PATH } from '@/features/journal';
import { cn } from '@mindra-ui';

import styles from './entry-import-breadcrumb.module.css';

/**
 * Breadcrumb of the entry import pages (design 4.17): "Kế toán", the way back, then the page,
 * "Bút toán nhập bù", "Kiểm tệp nhập" or the file. A phone shows only the way back.
 */
export const EntryImportBreadcrumb = ({ current }: { current: string }) => {
  const { t } = useTranslation(['entryImport', 'journal']);

  return (
    <nav
      aria-label={t('entryImport:breadcrumb')}
      className={cn(styles.breadcrumb, 'mindra-text-sm-regular')}
    >
      <Link className={cn(styles.crumb, styles.link)} to={ACCOUNTING_PATH}>
        {t('journal:overview.title')}
      </Link>
      <span aria-current="page" className={cn(styles.crumb, styles.current)}>
        {current}
      </span>
    </nav>
  );
};
