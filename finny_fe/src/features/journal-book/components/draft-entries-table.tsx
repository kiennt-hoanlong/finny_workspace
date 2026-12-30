import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath } from '@/features/journal';
import { formatVnDateTime } from '@/lib';
import {
  Badge,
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

import type { IDraftListState } from '@/features/journal';

interface IDraftEntryRowProps {
  entry: IJournalEntryListItem;
  /** The address of the tab as it stands: a draft deleted on its page leads back to it. */
  listPath: string;
}

/**
 * One entry that is not on the books. It opens from its posting date, as the design draws it: a
 * draft has no number to carry the link. One cancelled after an export to MISA held it is marked
 * "Cần xuất lại" (UC 4.7, 11b).
 */
const DraftEntryRow = ({ entry, listPath }: IDraftEntryRowProps) => {
  const { t } = useTranslation('journalBook');
  const state: IDraftListState = { draftList: listPath };
  // A draft shows the number its form showed, when the system is to number it.
  const documentNumber = entry.documentNumber ?? entry.expectedDocumentNumber;

  return (
    <GridRow>
      <GridCell>{entry.entryNumber ?? t('drafts.noEntryNumber')}</GridCell>
      <GridCell type="link">
        <Link state={state} to={journalEntryPath(entry.id)}>
          {formatIsoAsVnDate(entry.postingDate)}
        </Link>
      </GridCell>
      <GridCell className={styles.documentCell}>
        {documentNumber ?? t('drafts.noDocumentNumber')}
      </GridCell>
      <GridCell type="status">
        <div className={styles.badges}>
          <EntryStatusBadge status={entry.status} />
          {entry.needsMisaReexport ? (
            <Badge variant="warning">{t('entry.needsReexport')}</Badge>
          ) : null}
        </div>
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

interface IDraftEntriesTableProps extends Pick<IDraftEntryRowProps, 'listPath'> {
  entries: IJournalEntryListItem[];
}

/**
 * The nine columns of the tab "Bút toán nháp và đã hủy" (Figma 1475:254875), in the order the
 * server gives the entries (UC 4.7 bước 10): the drafts, the newest posting date on top, then the
 * cancelled ones by number.
 */
export const DraftEntriesTable = ({ entries, listPath }: IDraftEntriesTableProps) => {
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
            <DraftEntryRow key={entry.id} entry={entry} listPath={listPath} />
          ))}
        </GridBody>
      </DataGrid>
    </div>
  );
};
