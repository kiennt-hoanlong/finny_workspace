import { Fragment } from 'react';

import { ACCOUNTING_CURRENCY, sumDong } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { EntryMarksRow, formatForeignAmount, formatRate } from '@/features/journal';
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
import styles from './entry-lines-table.module.css';

import type { IJournalEntryImportOrigin, IJournalEntryLine } from '@finny/shared';

/** Brings the line a trace came for into view, in the middle of the screen. */
const showOnScreen = (row: HTMLTableRowElement | null): void => {
  row?.scrollIntoView?.({ block: 'center' });
};

/** What a line of an account that tracks the currency was typed and worked out from, else blank. */
const ForeignCells = ({ line }: { line: IJournalEntryLine }) => {
  const { t } = useTranslation('journal');
  const { foreignAmount, rateType, lineExchangeRate } = line;
  return (
    <>
      <GridCell type="number">
        {foreignAmount === null ? null : formatForeignAmount(foreignAmount)}
      </GridCell>
      <GridCell>{rateType ? t(`entryForm.foreign.rateTypes.${rateType}`) : null}</GridCell>
      <GridCell type="number">
        {lineExchangeRate === null ? null : formatRate(lineExchangeRate)}
      </GridCell>
    </>
  );
};

interface IEntryLineRowProps {
  line: IJournalEntryLine;
  isMarked: boolean;
  isRefused: boolean;
  isForeign: boolean;
  /** The account its row had in the old books; `undefined` where no line of the entry has one. */
  misaAccountCode: string | null | undefined;
}

/** One line, read only. A partner shows its code as drawn, the name in its tooltip. */
const EntryLineRow = ({
  line,
  isMarked,
  isRefused,
  isForeign,
  misaAccountCode,
}: IEntryLineRowProps) => {
  const { t } = useTranslation('journalBook');

  return (
    // The line a trace came for is marked as a selected row, and scrolled to.
    <GridRow
      ref={isMarked ? showOnScreen : undefined}
      className={cn(isRefused && styles.refused)}
      isSelected={isMarked || undefined}
    >
      <GridCell>{line.lineNo}</GridCell>
      <GridCell title={line.account.name}>{line.account.code}</GridCell>
      {isForeign ? <ForeignCells line={line} /> : null}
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
      {misaAccountCode === undefined ? null : <GridCell>{misaAccountCode}</GridCell>}
    </GridRow>
  );
};

/** Those of an entry in dong that came from no file. */
const COLUMN_COUNT = 11;
/** "Số nguyên tệ", "Loại tỷ giá", "Tỷ giá". */
const FOREIGN_COLUMN_COUNT = 3;

const NO_IMPORT: IJournalEntryImportOrigin = { lines: [], marks: [] };

interface IEntryLinesTableProps {
  lines: readonly IJournalEntryLine[];
  /** Of the entry: a foreign one adds the columns its lines were typed in. */
  currencyCode: string;
  /** The id of the line a trace came for: it is marked. */
  markedLineId?: string | null;
  /** The lines a posting was refused for: their text is red, as on the form. */
  refusedLineNos?: readonly number[];
  /** What its lines have from catch-up files (UC 4.17): one column more, the marks under them. */
  importOrigin?: IJournalEntryImportOrigin | null;
}

/**
 * The eleven columns of "Các dòng Nợ Có" (Figma 1475:262667), read only, with the row "Tổng", and
 * three more for an entry in a foreign currency (Figma 1823:72143). UF-2 shows a snapshot of an
 * entry with it too. It scrolls sideways where the page is narrower.
 */
export const EntryLinesTable = ({
  lines,
  currencyCode,
  markedLineId,
  refusedLineNos = [],
  importOrigin,
}: IEntryLinesTableProps) => {
  const { t } = useTranslation(['journalBook', 'journal', 'entryImport']);
  const isForeign = currencyCode !== ACCOUNTING_CURRENCY;
  const totalDebit = sumDong(lines.map(({ debit }) => debit));
  const totalCredit = sumDong(lines.map(({ credit }) => credit));
  const { lines: importedLines, marks } = importOrigin ?? NO_IMPORT;
  const hasMisaAccounts = importedLines.some(({ misaAccountCode }) => misaAccountCode !== null);
  const columnCount =
    COLUMN_COUNT + (isForeign ? FOREIGN_COLUMN_COUNT : 0) + (hasMisaAccounts ? 1 : 0);
  const getMisaAccount = (id: string): string | null =>
    importedLines.find(({ lineId }) => lineId === id)?.misaAccountCode ?? null;

  return (
    <div className={styles.scroll}>
      <DataGrid
        className={cn(
          styles.grid,
          isForeign && styles.foreign,
          hasMisaAccounts && styles.withMisaAccounts,
        )}
      >
        <GridHead>
          <GridRow>
            <GridHeaderCell className={styles.lineNo}>
              {t('entry.lines.column.lineNo')}
            </GridHeaderCell>
            <GridHeaderCell className={styles.account}>
              {t('entry.lines.column.account')}
            </GridHeaderCell>
            {isForeign ? (
              <>
                <GridHeaderCell className={styles.amount} type="number">
                  {t('journal:entryForm.foreign.foreignAmount')}
                </GridHeaderCell>
                <GridHeaderCell className={styles.rateType}>
                  {t('journal:entryForm.foreign.rateType')}
                </GridHeaderCell>
                <GridHeaderCell className={styles.rate} type="number">
                  {t('journal:entryForm.foreign.rate')}
                </GridHeaderCell>
              </>
            ) : null}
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
            {hasMisaAccounts ? (
              <GridHeaderCell className={styles.misaAccount}>
                {t('entryImport:entryMarks.misaAccount')}
              </GridHeaderCell>
            ) : null}
          </GridRow>
        </GridHead>
        <GridBody>
          {lines.map((line) => (
            <Fragment key={line.id}>
              <EntryLineRow
                isForeign={isForeign}
                isMarked={line.id === markedLineId}
                isRefused={refusedLineNos.includes(line.lineNo)}
                line={line}
                misaAccountCode={hasMisaAccounts ? getMisaAccount(line.id) : undefined}
              />
              <EntryMarksRow
                marks={marks.filter(({ lineId }) => lineId === line.id)}
                span={columnCount}
              />
            </Fragment>
          ))}
        </GridBody>
        <GridFoot>
          <GridRow>
            <GridCell />
            <GridCell>{t('entry.lines.total')}</GridCell>
            {isForeign ? <GridCell colSpan={FOREIGN_COLUMN_COUNT} /> : null}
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
            {hasMisaAccounts ? <GridCell /> : null}
          </GridRow>
        </GridFoot>
      </DataGrid>
    </div>
  );
};
