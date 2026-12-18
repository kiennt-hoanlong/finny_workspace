import { useTranslation } from 'react-i18next';

import {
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
import styles from './entry-lines-table.module.css';

import type { IJournalEntryLine } from '@finny/shared';

/** Brings the line a trace came for into view, in the middle of the screen. */
const showOnScreen = (row: HTMLTableRowElement | null): void => {
  row?.scrollIntoView?.({ block: 'center' });
};

/** One line, read only. A partner shows its code as drawn, the name in its tooltip. */
const EntryLineRow = ({ line, isMarked }: { line: IJournalEntryLine; isMarked: boolean }) => {
  const { t } = useTranslation('journalBook');

  return (
    // The line a trace came for is marked as a selected row, and scrolled to.
    <GridRow ref={isMarked ? showOnScreen : undefined} isSelected={isMarked || undefined}>
      <GridCell>{line.lineNo}</GridCell>
      <GridCell title={line.account.name}>{line.account.code}</GridCell>
      <GridCell type="number">{formatBookAmount(line.debit)}</GridCell>
      <GridCell type="number">{formatBookAmount(line.credit)}</GridCell>
      <GridCell title={line.partner?.name}>{line.partner?.code}</GridCell>
      <GridCell>{line.department?.name}</GridCell>
      <GridCell>{line.expenseItem?.name}</GridCell>
      <GridCell>
        {line.payrollMasked ? t('entry.lines.maskedEmployee') : line.employee?.name}
      </GridCell>
      <GridCell>{line.fundSource?.name}</GridCell>
      <GridCell>{line.dueDate ? formatIsoAsVnDate(line.dueDate) : null}</GridCell>
      <GridCell>{line.contraAccountText}</GridCell>
    </GridRow>
  );
};

interface IEntryLinesTableProps {
  lines: readonly IJournalEntryLine[];
  /** The id of the line a trace came for: it is marked. */
  markedLineId?: string | null;
}

/**
 * The eleven columns of "Các dòng Nợ Có" (Figma 1475:262667), read only, with the row "Tổng".
 * UF-2 shows a snapshot of an entry with it too. It scrolls sideways where the page is narrower.
 */
export const EntryLinesTable = ({ lines, markedLineId }: IEntryLinesTableProps) => {
  const { t } = useTranslation('journalBook');
  const totalDebit = lines.reduce((sum, line) => sum + line.debit, 0);
  const totalCredit = lines.reduce((sum, line) => sum + line.credit, 0);

  return (
    <div className={styles.scroll}>
      <DataGrid className={styles.grid}>
        <GridHead>
          <GridRow>
            <GridHeaderCell className={styles.lineNo}>
              {t('entry.lines.column.lineNo')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.account}>
              {t('entry.lines.column.account')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.amount} type="number">
              {t('entry.lines.column.debit')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.amount} type="number">
              {t('entry.lines.column.credit')}
            </GridHeaderCell>
            <GridHeaderCell>{t('entry.lines.column.partner')}</GridHeaderCell>
            <GridHeaderCell>{t('entry.lines.column.department')}</GridHeaderCell>
            <GridHeaderCell>{t('entry.lines.column.expenseItem')}</GridHeaderCell>
            <GridHeaderCell>{t('entry.lines.column.employee')}</GridHeaderCell>
            <GridHeaderCell>{t('entry.lines.column.fundSource')}</GridHeaderCell>
            <GridHeaderCell className={styles.dueDate}>
              {t('entry.lines.column.dueDate')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.contra}>
              {t('entry.lines.column.contraAccount')}
            </GridHeaderCell>
          </GridRow>
        </GridHead>
        <GridBody>
          {lines.map((line) => (
            <EntryLineRow key={line.id} isMarked={line.id === markedLineId} line={line} />
          ))}
        </GridBody>
        <GridFoot>
          <GridRow>
            <GridCell />
            <GridCell>{t('entry.lines.total')}</GridCell>
            <GridCell type="total">{formatVnNumber(totalDebit, 0)}</GridCell>
            <GridCell type="total">{formatVnNumber(totalCredit, 0)}</GridCell>
            <GridCell>
              {t('entry.lines.difference', {
                amount: formatVnNumber(totalDebit - totalCredit, 0),
              })}
            </GridCell>
            <GridCell />
            <GridCell />
            <GridCell />
            <GridCell />
            <GridCell />
            <GridCell />
          </GridRow>
        </GridFoot>
      </DataGrid>
    </div>
  );
};
