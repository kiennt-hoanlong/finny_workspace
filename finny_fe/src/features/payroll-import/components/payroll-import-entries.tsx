import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { getErrorTextKey } from '@/lib';
import { Button, cn, formatVnNumber, Skeleton } from '@mindra-ui';

import { usePayrollImportEntries } from '../use-payroll-import-entries';
import styles from './payroll-import-entries.module.css';
import { PayrollImportEntryTable } from './payroll-import-entry-table';
import { PayrollSectionCard } from './payroll-section-card';

/**
 * "Bút toán của lần nhập" (UC 4.16 bước 4 and 5): one entry an employee, in the order of the
 * employee codes, each a way to its own page. The design has no card for it yet; the columns are
 * those of the entries of an import in design 4.17. The card loads apart from the import: a
 * failure here leaves the rest of the page standing.
 */
export const PayrollImportEntries = ({ importId }: { importId: string }) => {
  const { t } = useTranslation(['payrollImport', 'common']);
  const { query, setPage } = usePayrollImportEntries(importId);
  const title = t('payrollImport:detail.entries.title');

  if (query.data) {
    const { items, meta } = query.data;
    const total = formatVnNumber(meta.total, 0);
    return (
      <>
        <PayrollSectionCard
          isStale={query.isPlaceholderData}
          note={t('payrollImport:detail.entries.count', { count: meta.total, total })}
          title={title}
        >
          <PayrollImportEntryTable entries={items} />
        </PayrollSectionCard>
        {meta.totalPages > 1 || meta.page > 1 ? (
          <BookPager meta={meta} onPageChange={setPage} />
        ) : null}
      </>
    );
  }

  if (query.isPending) {
    return (
      <PayrollSectionCard title={title}>
        <Skeleton aria-busy="true" className={styles.skeleton} />
      </PayrollSectionCard>
    );
  }

  const handleRetry = (): void => {
    void query.refetch();
  };
  return (
    <PayrollSectionCard title={title}>
      <div className={styles.failed}>
        <p className={cn(styles.error, 'mindra-text-sm-regular')} role="alert">
          {t(`common:${getErrorTextKey(query.error)}`)}
        </p>
        <Button onClick={handleRetry} size="sm" variant="outline">
          {t('common:error.retry')}
        </Button>
      </div>
    </PayrollSectionCard>
  );
};
