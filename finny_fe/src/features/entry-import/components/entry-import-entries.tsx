import { EEntryImportStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { BookPager } from '@/features/journal';
import { getErrorTextKey, useKeptRead } from '@/lib';
import { Button, cn, Skeleton } from '@mindra-ui';

import { countOf } from '../format';
import { useEntryImportEntries } from '../use-entry-import-entries';
import styles from './entry-import-entries.module.css';
import { EntryImportEntryTable } from './entry-import-entry-table';
import { EntrySectionCard } from './entry-section-card';

import type { IEntryImportDetail } from '@finny/shared';

/**
 * "Bút toán của lần nhập" (design 4.17 bước 4; UC 4.17 bước 4): the entries made of the file, in
 * its order, each a way to its own page, with the totals of the whole import to hold against the
 * file. The card loads apart from the import: a failure here leaves the rest of the page standing.
 */
export const EntryImportEntries = ({ detail }: { detail: IEntryImportDetail }) => {
  const { t } = useTranslation(['entryImport', 'common']);
  const { query, setPage } = useEntryImportEntries(detail.id);
  const { data, failure } = useKeptRead(query);
  const title = t(
    detail.status === EEntryImportStatus.Draft
      ? 'entryImport:detail.entries.draftTitle'
      : 'entryImport:detail.entries.title',
  );

  if (data) {
    const { items, meta } = data;
    return (
      <>
        <EntrySectionCard
          isStale={query.isPlaceholderData}
          note={t('entryImport:entries', countOf(meta.total))}
          title={title}
        >
          {meta.total === 0 ? (
            <p className={cn(styles.empty, 'mindra-text-sm-regular')}>
              {t('entryImport:detail.entries.empty')}
            </p>
          ) : (
            <EntryImportEntryTable detail={detail} entries={items} />
          )}
        </EntrySectionCard>
        {meta.totalPages > 1 || meta.page > 1 ? (
          <BookPager meta={meta} onPageChange={setPage} />
        ) : null}
      </>
    );
  }
  if (!failure) {
    return (
      <EntrySectionCard title={title}>
        <Skeleton aria-busy="true" className={styles.skeleton} />
      </EntrySectionCard>
    );
  }
  return (
    <EntrySectionCard title={title}>
      <div className={styles.failed}>
        <p className={cn(styles.error, 'mindra-text-sm-regular')} role="alert">
          {t(`common:${getErrorTextKey(failure.error)}`)}
        </p>
        <Button onClick={failure.onRetry} size="sm" variant="outline">
          {t('common:error.retry')}
        </Button>
      </div>
    </EntrySectionCard>
  );
};
