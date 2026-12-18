import { EJournalEntryRelation } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath } from '@/features/journal';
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

import type { IEntrySlotProps } from './entry-detail-slots';

/** The ties the design draws: the original and its reversal. Copies wait for theirs (V5). */
const DRAWN_RELATIONS: readonly EJournalEntryRelation[] = [
  EJournalEntryRelation.Original,
  EJournalEntryRelation.Reversal,
];

/** "Bút toán liên quan" (Figma 1475:219326): shown only when the entry has a drawn tie. */
export const EntryRelatedCard = ({ entry }: IEntrySlotProps) => {
  const { t } = useTranslation('journalBook');
  const related = entry.related.filter((item) => DRAWN_RELATIONS.includes(item.relation));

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
                  <Link to={journalEntryPath(item.id)}>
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
