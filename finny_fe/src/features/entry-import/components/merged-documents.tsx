import { EMergedRowsState, sumDong } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { BookPager, journalEntryPath } from '@/features/journal';
import {
  cn,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { countOf, formatRowNos } from '../format';
import { nameMergeTarget } from '../shared-rows-text';
import { usePagedList } from '../use-paged-list';
import { EntrySectionCard } from './entry-section-card';
import styles from './merged-documents.module.css';

import type { IEntryImportMergedDocument } from '@finny/shared';

type TReceivingEntryProps = Pick<IEntryImportMergedDocument, 'entry' | 'rowsState'>;

/**
 * "Bút toán nhận": its number, or the document number of a draft. Deleted since, or without the rows
 * any more, as once the import is cancelled, it says so.
 */
const ReceivingEntry = ({ entry, rowsState }: TReceivingEntryProps) => {
  const { t } = useTranslation('entryImport');
  if (!entry) return t('detail.merged.deleted');
  const name = nameMergeTarget(t, entry);
  const isTakenOut = rowsState === EMergedRowsState.TakenOut;
  return (
    <Link className={styles.link} to={journalEntryPath(entry.id)}>
      {isTakenOut ? t('detail.merged.takenOut', { entry: name }) : name}
    </Link>
  );
};

/** Nothing when an amount is kept from the reader. */
const composeTotal = (documents: readonly IEntryImportMergedDocument[]): string | null => {
  const amounts = documents.flatMap(({ totalAmount }) => totalAmount ?? []);
  return amounts.length === documents.length ? formatVnNumber(sumDong(amounts), 0) : null;
};

/**
 * The documents whose rows went into a draft that was there already (2k): their rows, that entry and
 * their total, to hold the totals of the import against the file. Design 4.17 draws no card for them.
 */
export const MergedDocuments = ({
  documents,
}: {
  documents: readonly IEntryImportMergedDocument[];
}) => {
  const { t } = useTranslation('entryImport');
  const { items, meta, setPage } = usePagedList(documents);

  return (
    <>
      <EntrySectionCard
        note={t('documents', countOf(documents.length))}
        title={t('detail.merged.title')}
      >
        <DataGrid className={styles.grid}>
          <GridHead>
            <GridRow>
              <GridHeaderCell className={styles.number}>
                {t('detail.merged.column.documentNumber')}
              </GridHeaderCell>
              <GridHeaderCell className={cn(styles.rows, styles.fromTablet)}>
                {t('detail.merged.column.rows')}
              </GridHeaderCell>
              <GridHeaderCell>{t('detail.merged.column.entry')}</GridHeaderCell>
              <GridHeaderCell className={styles.total} type="number">
                {t('detail.merged.column.total')}
              </GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {items.map(({ documentNumber, rowNos, totalAmount, entry, rowsState }) => (
              <GridRow key={rowNos[0]}>
                <GridCell>{documentNumber}</GridCell>
                <GridCell className={styles.fromTablet}>{formatRowNos(rowNos)}</GridCell>
                <GridCell>
                  <ReceivingEntry entry={entry} rowsState={rowsState} />
                </GridCell>
                <GridCell type="number">
                  {totalAmount === null ? null : formatVnNumber(totalAmount, 0)}
                </GridCell>
              </GridRow>
            ))}
          </GridBody>
          <GridFoot>
            <GridRow>
              <GridCell>{t('detail.entries.total')}</GridCell>
              <GridCell className={styles.fromTablet} />
              <GridCell />
              <GridCell type="total">{composeTotal(documents)}</GridCell>
            </GridRow>
          </GridFoot>
        </DataGrid>
      </EntrySectionCard>
      {meta.totalPages > 1 ? <BookPager meta={meta} onPageChange={setPage} /> : null}
    </>
  );
};
