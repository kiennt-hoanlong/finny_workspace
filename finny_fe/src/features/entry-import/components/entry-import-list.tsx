import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { cn } from '@mindra-ui';

import { countOf } from '../format';
import { EntryImportCards } from './entry-import-cards';
import styles from './entry-import-list.module.css';
import { EntryImportTable } from './entry-import-table';
import { EntrySectionCard } from './entry-section-card';

import type { IEntryImport, IPaginationMeta } from '@finny/shared';

interface IEntryImportListProps {
  imports: IEntryImport[];
  meta: IPaginationMeta;
  /** The imports are of the page left, kept while the page asked for is read. */
  isStale: boolean;
  onPageChange: (page: number) => void;
}

/**
 * The "Các lần nhập" card of design 4.17 bước 1, newest import first: a grid from a tablet up, one
 * item an import on a phone. The pager shows once the imports no longer fit one page, and on a page
 * other than the first.
 */
export const EntryImportList = ({
  imports,
  meta,
  isStale,
  onPageChange,
}: IEntryImportListProps) => {
  const { t } = useTranslation('entryImport');
  const hasPager = meta.totalPages > 1 || meta.page > 1;

  return (
    <>
      <EntrySectionCard
        isStale={isStale}
        note={t('list.count', countOf(meta.total))}
        title={t('list.imports')}
      >
        {imports.length === 0 ? (
          <p className={cn(styles.empty, 'mindra-text-sm-regular')}>{t('list.empty')}</p>
        ) : (
          <>
            <EntryImportTable className={styles.table} imports={imports} />
            <EntryImportCards className={styles.cards} imports={imports} />
          </>
        )}
      </EntrySectionCard>
      {hasPager ? <BookPager meta={meta} onPageChange={onPageChange} /> : null}
    </>
  );
};
