import { EJournalEntryRelation, ON_BOOK_ENTRY_STATUSES } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link, useLocation } from 'react-router';

import { journalEntryPath, misaEntryPath } from '@/features/journal';
import {
  Card,
  cn,
  DataGrid,
  formatIsoAsVnDate,
  GridBody,
  GridCell,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import bookStyles from './book-card.module.css';
import tableStyles from './book-table.module.css';
import styles from './entry-related-card.module.css';

import type { EJournalEntryStatus, IRelatedJournalEntry } from '@finny/shared';

import type { IEntrySlotProps } from './entry-detail-slots';

/** The ties the design draws: the original and its reversal. Copies wait for theirs (V5). */
const DRAWN_RELATIONS: readonly EJournalEntryRelation[] = [
  EJournalEntryRelation.Original,
  EJournalEntryRelation.Reversal,
];

/** On the books, so in their MISA version too: a draft reversal opens on its own page. */
const ON_BOOKS: readonly EJournalEntryStatus[] = ON_BOOK_ENTRY_STATUSES;

interface IEntryRelatedCardProps extends IEntrySlotProps {
  /** The links stay in the MISA version, and lead on to the list this page was opened from. */
  isMisaVersion?: boolean;
}

/** "Bút toán liên quan" (Figma 1475:219326): shown only when the entry has a drawn tie. */
export const EntryRelatedCard = ({ entry, isMisaVersion = false }: IEntryRelatedCardProps) => {
  const { t } = useTranslation('journalBook');
  const { state } = useLocation();
  const related = entry.related.filter((item) => DRAWN_RELATIONS.includes(item.relation));
  const toEntry = ({ id, status }: IRelatedJournalEntry): string =>
    isMisaVersion && ON_BOOKS.includes(status) ? misaEntryPath(id) : journalEntryPath(id);

  if (related.length === 0) return null;

  return (
    <Card className={bookStyles.card}>
      <div className={bookStyles.header}>
        <h2 className={cn(bookStyles.title, 'mindra-text-base-semibold')}>
          {t('entry.related.title')}
        </h2>
      </div>
      <div className={styles.scroll}>
        <DataGrid className={styles.grid}>
          <GridHead>
            <GridRow>
              <GridHeaderCell className={styles.number}>
                {t('entry.related.column.entryNumber')}
              </GridHeaderCell>
              <GridHeaderCell className={styles.kind}>
                {t('entry.related.column.kind')}
              </GridHeaderCell>
              <GridHeaderCell className={styles.day}>
                {t('entry.related.column.postingDate')}
              </GridHeaderCell>
              <GridHeaderCell>{t('entry.related.column.reason')}</GridHeaderCell>
            </GridRow>
          </GridHead>
          <GridBody>
            {related.map((item) => (
              <GridRow key={item.id}>
                <GridCell type="link">
                  <Link state={isMisaVersion ? state : undefined} to={toEntry(item)}>
                    {item.entryNumber ?? t('entry.noEntryNumber')}
                  </Link>
                </GridCell>
                <GridCell>{t(`entry.kind.${item.kind}`)}</GridCell>
                <GridCell>{formatIsoAsVnDate(item.postingDate)}</GridCell>
                <GridCell className={tableStyles.fill} title={item.reason ?? undefined}>
                  {item.reason}
                </GridCell>
              </GridRow>
            ))}
          </GridBody>
        </DataGrid>
      </div>
    </Card>
  );
};
