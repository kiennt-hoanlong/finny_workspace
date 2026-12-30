import { useTranslation } from 'react-i18next';

import { formatForeignAmount, formatRate, NotDeductibleTag } from '@/features/journal';
import { cn, formatIsoAsVnDate, GridCell, GridRow } from '@mindra-ui';

import { formatBookAmount } from '../format';
import styles from './entry-lines-table.module.css';

import type { IJournalEntryLine } from '@finny/shared';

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
export const EntryLineRow = ({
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
      <GridCell>
        {line.expenseItem?.name}
        {line.isDeductible === false ? (
          <div className={styles.tag}>
            <NotDeductibleTag />
          </div>
        ) : null}
      </GridCell>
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
