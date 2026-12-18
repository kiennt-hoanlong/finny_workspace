import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath } from '@/features/journal';
import { formatVnDateTime } from '@/lib';
import {
  DataGrid,
  formatIsoAsVnDate,
  formatVnNumber,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import bookStyles from './book-table.module.css';
import styles from './draft-entries-table.module.css';
import { EntryStatusBadge } from './entry-status-badge';

import type { IJournalEntryListItem } from '@finny/shared';

/**
 * One entry that is not on the books. It opens from its posting date, as the design draws it: a
 * draft has no number to carry the link.
 */
const DraftEntryRow = ({ entry }: { entry: IJournalEntryListItem }) => {
  const { t } = useTranslation('journalBook');
  // A draft shows the number its form showed, when the system is to number it.
  const documentNumber = entry.documentNumber ?? entry.expectedDocumentNumber;

  return (
    <GridRow>
      <GridCell>{entry.entryNumber ?? t('drafts.noEntryNumber')}</GridCell>
      <GridCell type="link">
        <Link to={journalEntryPath(entry.id)}>{formatIsoAsVnDate(entry.postingDate)}</Link>
      </GridCell>
      <GridCell className={styles.documentCell}>
        {documentNumber ?? t('drafts.noDocumentNumber')}
      </GridCell>
      <GridCell className={styles.statusCell} type="status">
        <EntryStatusBadge status={entry.status} />
      </GridCell>
      <GridCell className={bookStyles.fill} title={entry.description ?? undefined}>
        {entry.description ?? t('journal.maskedDescription')}
      </GridCell>
      <GridCell>{entry.cancelledBy?.name}</GridCell>
      <GridCell>
        {entry.cancelledAt ? formatVnDateTime(new Date(entry.cancelledAt)) : null}
      </GridCell>
      <GridCell type="number">{formatVnNumber(entry.totalAmount, 0)}</GridCell>
      <GridCell className={styles.reasonCell} title={entry.cancelReason ?? undefined}>
        {entry.cancelReason}
      </GridCell>
    </GridRow>
  );
};

/**
 * The nine columns of the tab "Bút toán nháp và đã hủy" (Figma 1475:254875), in the order the
 * server gives the entries: the numbered ones first, then the drafts by posting date.
 */
export const DraftEntriesTable = ({ entries }: { entries: IJournalEntryListItem[] }) => {
  const { t } = useTranslation('journalBook');

  return (
    <div className={bookStyles.scroll}>
      <DataGrid className={bookStyles.grid}>
        <GridHead>
          <GridRow>
            <GridHeaderCell className={styles.number}>
              {t('journal.column.entryNumber')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.day} title={t('journal.column.postingDate')}>
              {t('journal.column.postingDate')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.document}>
              {t('journal.column.documentNumber')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.status}>{t('drafts.column.status')}</GridHeaderCell>
            <GridHeaderCell>{t('journal.column.description')}</GridHeaderCell>
            <GridHeaderCell className={styles.user}>
              {t('drafts.column.cancelledBy')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.moment}>
              {t('drafts.column.cancelledAt')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.amount} type="number">
              {t('drafts.column.totalAmount')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.reason}>
              {t('drafts.column.cancelReason')}
            </GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {entries.map((entry) => (
            <DraftEntryRow key={entry.id} entry={entry} />
          ))}
        </GridBody>
      </DataGrid>
    </div>
  );
};
