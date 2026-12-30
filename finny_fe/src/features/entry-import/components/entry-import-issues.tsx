import { useState } from 'react';

import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { BookPager, journalEntryPath } from '@/features/journal';
import { useKeptRead } from '@/lib';
import { cn, DataGrid, GridBody, GridCell, GridHead, GridHeaderCell, GridRow } from '@mindra-ui';

import { countOf } from '../format';
import { useEntryImportIssuesQuery } from '../hooks';
import { useIssueRows } from '../use-issue-rows';
import { usePageWithinRange } from '../use-page-within-range';
import styles from './entry-import-issues.module.css';
import { EntrySectionCard } from './entry-section-card';
import { EntrySectionFailure } from './entry-section-failure';

interface IEntryImportIssuesProps {
  importId: string;
  /** The import was posted in part, or tried to be: what is left is why (5a). */
  isTried: boolean;
}

/**
 * What keeps the drafts of an import from being posted as they are now (UC 4.17, 5a; Figma
 * 1680:310882): the draft, which opens on its own page, the row of the file and what is wrong, 50 a
 * page. Worked out again each time the import is read, so it goes with what is completed. Nothing is
 * shown until something is known to be wrong.
 */
export const EntryImportIssues = ({ importId, isTried }: IEntryImportIssuesProps) => {
  const { t } = useTranslation('entryImport');
  const [page, setPage] = useState(1);
  const query = useEntryImportIssuesQuery(importId, { page });
  const { data, failure } = useKeptRead(query);
  const rows = useIssueRows(data?.items ?? []);
  usePageWithinRange(query.isPlaceholderData ? undefined : data?.meta, setPage);

  const words = isTried ? 'detail.issues.tried' : 'detail.issues.waiting';
  if (failure) {
    return (
      <EntrySectionCard title={t(`${words}.title`)}>
        <EntrySectionFailure error={failure.error} onRetry={failure.onRetry} />
      </EntrySectionCard>
    );
  }
  if (!data || data.meta.total === 0) return null;

  return (
    <>
      <EntrySectionCard
        isStale={query.isPlaceholderData}
        note={t(`${words}.count`, countOf(data.meta.total))}
        title={t(`${words}.title`)}
      >
        <DataGrid className={styles.grid}>
          <GridHead>
            <GridRow>
              <GridHeaderCell className={styles.entry}>
                {t('detail.issues.column.entry')}
              </GridHeaderCell>
              <GridHeaderCell className={cn(styles.row, styles.fromTablet)}>
                {t('detail.issues.column.row')}
              </GridHeaderCell>
              <GridHeaderCell>{t(`${words}.column`)}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {rows.map(({ key, entryId, name, rowNo, text }) => (
              <GridRow key={key}>
                <GridCell type="link">
                  <Link to={journalEntryPath(entryId)}>{name}</Link>
                </GridCell>
                <GridCell className={styles.fromTablet}>{rowNo}</GridCell>
                <GridCell>{text}</GridCell>
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </EntrySectionCard>
      {data.meta.totalPages > 1 ? <BookPager meta={data.meta} onPageChange={setPage} /> : null}
    </>
  );
};
