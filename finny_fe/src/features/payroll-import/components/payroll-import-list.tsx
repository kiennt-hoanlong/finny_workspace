import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { cn, formatVnNumber } from '@mindra-ui';

import { PayrollImportCards } from './payroll-import-cards';
import styles from './payroll-import-list.module.css';
import { PayrollImportTable } from './payroll-import-table';
import { PayrollSectionCard } from './payroll-section-card';

import type { IPaginationMeta, IPayrollImport } from '@finny/shared';

import type { TPayrollImportAction } from '../use-payroll-import-action-problem';

interface IPayrollImportListProps {
  imports: IPayrollImport[];
  meta: IPaginationMeta;
  /** The imports are of the page left, kept while the page asked for is read. */
  isStale: boolean;
  onPageChange: (page: number) => void;
  /** "Hủy lần nhập" or "Xóa lần nhập" chosen in the menu of a row. */
  onAction: (action: TPayrollImportAction, payrollImport: IPayrollImport) => void;
}

/**
 * The "Các lần nhập" card of design 4.16 bước 1, newest import first: a grid from a tablet up, one
 * item an import on a phone, which acts on an import from its page. The pager shows once the imports no longer fit one page, and on a
 * page other than the first.
 */
export const PayrollImportList = ({
  imports,
  meta,
  isStale,
  onPageChange,
  onAction,
}: IPayrollImportListProps) => {
  const { t } = useTranslation('payrollImport');
  const note = t('list.count', { count: meta.total, total: formatVnNumber(meta.total, 0) });
  const hasPager = meta.totalPages > 1 || meta.page > 1;

  return (
    <>
      <PayrollSectionCard isStale={isStale} note={note} title={t('list.imports')}>
        {imports.length === 0 ? (
          <div className={styles.empty}>
            <p className={cn(styles.emptyTitle, 'mindra-text-sm-medium')}>{t('list.empty')}</p>
            <p className={cn(styles.emptyHint, 'mindra-text-sm-regular')}>{t('list.emptyHint')}</p>
          </div>
        ) : (
          <>
            <PayrollImportTable className={styles.table} imports={imports} onAction={onAction} />
            <PayrollImportCards className={styles.cards} imports={imports} />
          </>
        )}
      </PayrollSectionCard>
      {hasPager ? <BookPager meta={meta} onPageChange={onPageChange} /> : null}
    </>
  );
};
