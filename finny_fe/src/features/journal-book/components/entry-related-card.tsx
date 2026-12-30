import { EJournalEntryRelation, EJournalEntryStatus } from '@finny/shared';
import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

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
import { EntryStatusBadge } from './entry-status-badge';
import { useRelatedEntryLink } from './use-related-entry-link';

import type { IEntrySlotProps } from './entry-detail-slots';

/** The ties the design draws: the original and its reversal. Copies wait for theirs (V5). */
const DRAWN_RELATIONS: readonly EJournalEntryRelation[] = [
  EJournalEntryRelation.Original,
  EJournalEntryRelation.Reversal,
];

interface IEntryRelatedCardProps extends IEntrySlotProps {
  /** The links stay in the MISA version. */
  isMisaVersion?: boolean;
}

/**
 * "Bút toán liên quan" (Figma 1475:219326): shown only when the entry has a drawn tie. A reversal
 * cancelled since is still one, and says that it is.
 */
export const EntryRelatedCard = ({ entry, isMisaVersion = false }: IEntryRelatedCardProps) => {
  const { t } = useTranslation('journalBook');
  const getLink = useRelatedEntryLink(isMisaVersion);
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
                  <Link {...getLink(item)}>{item.entryNumber ?? t('entry.noEntryNumber')}</Link>
                </GridCell>
                <GridCell>
                  <span className={styles.tie}>
                    {t(`entry.kind.${item.kind}`)}
                    {item.status === EJournalEntryStatus.Cancelled ? (
                      <EntryStatusBadge status={item.status} />
                    ) : null}
                  </span>
                </GridCell>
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
