import { useTranslation } from 'react-i18next';
import { Link } from 'react-router';

import { journalEntryPath, misaEntryPath, TRACE_STATE } from '@/features/journal';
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
import { MisaStandingCells, MisaStandingHeaderCells } from './misa-standing-cells';

import type { IGeneralJournalLine, IGeneralJournalMeta } from '@finny/shared';

import type { IMisaListState } from '@/features/journal';

interface IJournalLineProps {
  line: IGeneralJournalLine;
  /** The address of the journal as it stands. */
  listPath: string;
}

/**
 * Opens the entry in the version of the books on screen (QT-40 c; UC 4.18 bước 2), this line brought
 * out there, and "Quay lại" back to the journal as it stands (UC 4.9 bước 3, 5).
 */
const EntryLink = ({ line, listPath }: IJournalLineProps) => {
  const misaState: IMisaListState = { misaList: listPath };
  return line.misa ? (
    <Link state={{ ...TRACE_STATE, ...misaState }} to={misaEntryPath(line.entryId, line.lineId)}>
      {line.entryNumber}
    </Link>
  ) : (
    <Link state={TRACE_STATE} to={journalEntryPath(line.entryId, line.lineId)}>
      {line.entryNumber}
    </Link>
  );
};

/** One line of a posted entry. */
const JournalLineRow = ({ line, listPath }: IJournalLineProps) => {
  const { t } = useTranslation('journalBook');
  const { misa } = line;
  const postingDay = formatIsoAsVnDate(line.postingDate);
  const postedDay = formatVnDate(new Date(line.postedAt));
  // As the design draws it: the entry was posted on another day than its posting date, or, in the
  // MISA version, it is marked.
  const isTinted = misa ? misa.labels.length > 0 : postedDay !== postingDay;

  return (
    <GridRow className={cn(isTinted && styles.tinted)}>
      <GridCell>{postingDay}</GridCell>
      <GridCell type="link">
        <EntryLink line={line} listPath={listPath} />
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
      {misa ? <MisaStandingCells standing={misa} /> : null}
    </GridRow>
  );
};

interface IGeneralJournalTableProps extends Pick<IJournalLineProps, 'listPath'> {
  lines: IGeneralJournalLine[];
  /** Its totals are of every line the filters keep, whatever the page: they are not summed here. */
  meta: IGeneralJournalMeta;
}

/**
 * The ten columns of "Sổ Nhật ký chung" (mẫu S03a-DN; Figma 738:45410), in the order the server
 * gives the lines (QT-38), and the row "Tổng cộng"; two columns more in the MISA version (Figma
 * 1680:304636). Narrower than a desktop, the table scrolls sideways inside its card.
 */
export const GeneralJournalTable = ({ lines, listPath, meta }: IGeneralJournalTableProps) => {
  const { t } = useTranslation(['journalBook', 'journal']);
  // Told by the lines, not by the address: those of the other version stay while this one loads.
  const isMisa = lines.some(({ misa }) => misa !== null);

  return (
    <div className={isMisa ? styles.misaScroll : bookStyles.scroll}>
      <DataGrid className={cn(bookStyles.grid, styles.grid, isMisa && styles.misaGrid)}>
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
            {isMisa ? <MisaStandingHeaderCells /> : null}
          </GridRow>
        </GridHead>
        <GridBody>
          {lines.map((line) => (
            <JournalLineRow
              key={`${line.entryId}-${line.lineNo}`}
              line={line}
              listPath={listPath}
            />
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
            {isMisa ? <MisaStandingCells standing={null} /> : null}
          </GridRow>
        </GridFoot>
      </DataGrid>
    </div>
  );
};
