import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath } from '@/features/journal';
import { formatVnDate } from '@/lib';
import {
  cn,
  DataGrid,
  formatIsoAsVnDate,
  formatVnNumber,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { formatBookAmount } from '../format';
import bookStyles from './book-table.module.css';
import styles from './general-journal-table.module.css';

import type { IGeneralJournalLine, IGeneralJournalMeta } from '@finny/shared';

/** One line of a posted entry. Opening the entry is the link on its number (QT-40 c). */
const JournalLineRow = ({ line }: { line: IGeneralJournalLine }) => {
  const { t } = useTranslation('journalBook');
  const postingDay = formatIsoAsVnDate(line.postingDate);
  const postedDay = formatVnDate(new Date(line.postedAt));

  return (
    // Tinted as the design draws it: the entry was posted on another day than its posting date.
    <GridRow className={cn(postedDay !== postingDay && styles.late)}>
      <GridCell>{postingDay}</GridCell>
      <GridCell type="link">
        <Link to={journalEntryPath(line.entryId)}>{line.entryNumber}</Link>
      </GridCell>
      <GridCell>{line.documentNumber}</GridCell>
      <GridCell>{formatIsoAsVnDate(line.documentDate)}</GridCell>
      <GridCell className={bookStyles.fill} title={line.description ?? undefined}>
        {line.description ?? t('journal.maskedDescription')}
      </GridCell>
      <GridCell title={line.account.name}>{line.account.code}</GridCell>
      <GridCell>{line.contraAccountText}</GridCell>
      <GridCell type="number">{formatBookAmount(line.debit)}</GridCell>
      <GridCell type="number">{formatBookAmount(line.credit)}</GridCell>
      <GridCell>{postedDay}</GridCell>
    </GridRow>
  );
};

interface IGeneralJournalTableProps {
  lines: IGeneralJournalLine[];
  /** Its totals are of every line the filters keep, whatever the page: they are not summed here. */
  meta: IGeneralJournalMeta;
}

/**
 * The ten columns of "Sổ Nhật ký chung" (mẫu S03a-DN; Figma 738:45410), in the order the server
 * gives the lines (QT-38), and the row "Tổng cộng". Narrower than a desktop, the table scrolls
 * sideways inside its card.
 */
export const GeneralJournalTable = ({ lines, meta }: IGeneralJournalTableProps) => {
  const { t } = useTranslation(['journalBook', 'journal']);

  return (
    <div className={bookStyles.scroll}>
      <DataGrid className={cn(bookStyles.grid, styles.grid)}>
        <GridHead>
          <GridRow>
            <GridHeaderCell className={styles.day}>
              {t('journal.column.postingDate')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.day}>
              {t('journal.column.entryNumber')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.document}>
              {t('journal.column.documentNumber')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.documentDay}>
              {t('journal.column.documentDate')}
            </GridHeaderCell>
            <GridHeaderCell>{t('journal.column.description')}</GridHeaderCell>
            <GridHeaderCell className={styles.account}>
              {t('journal.column.account')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.contra}>
              {t('journal.column.contraAccount')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.amount} type="number">
              {t('journal:side.DEBIT')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.amount} type="number">
              {t('journal:side.CREDIT')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.posted}>
              {t('journal.column.postedAt')}
            </GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {lines.map((line) => (
            <JournalLineRow key={`${line.entryId}-${line.lineNo}`} line={line} />
          ))}
        </GridBody>
        <GridFoot>
          <GridRow>
            <GridCell />
            <GridCell />
            <GridCell />
            <GridCell />
            <GridCell>{t('journal.total')}</GridCell>
            <GridCell />
            <GridCell />
            <GridCell type="number">{formatVnNumber(meta.totalDebit, 0)}</GridCell>
            <GridCell type="number">{formatVnNumber(meta.totalCredit, 0)}</GridCell>
            <GridCell />
          </GridRow>
        </GridFoot>
      </DataGrid>
    </div>
  );
};
