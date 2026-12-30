import { EDiscrepancyField } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { formatMonth, useBalanceFormat } from '@/features/journal';
import { cn, GridBody, GridCell, GridRow } from '@mindra-ui';

import { formatAmount } from '../format';
import { AccountLink } from './account-link';
import styles from './reconciliation.module.css';
import { useLineLabels } from './use-line-labels';

import type { IDiscrepancySubject } from '@finny/shared';
import type { ReactNode } from 'react';

/** The columns that say whose balance it is: blank but on the first row of a line. */
const SUBJECT_COLUMNS = ['period', 'account', 'party', 'mismatchedFields'] as const;

/** A column after the pairs, by the key of its header. */
export interface IDiscrepancyColumn<TLine> {
  name: 'firstRun' | 'lastRun' | 'status' | 'resolutionStatus' | 'note';
  render: (line: TLine) => ReactNode;
}

interface IDiscrepancyRowsProps<TLine extends IDiscrepancySubject> {
  line: TLine;
  columns: readonly IDiscrepancyColumn<TLine>[];
  marksMismatch: boolean;
  /** `undefined` where no line is chosen. */
  isSelected: boolean | undefined;
  onSelect: (() => void) | undefined;
}

/**
 * One discrepancy line: a row for its debit turnover, its credit turnover and its closing balance,
 * always the three of them (Bảng 4.13, "Cặp"). They are chosen together, by a click on any of them
 * or by the button of the period.
 */
export const DiscrepancyRows = <TLine extends IDiscrepancySubject>({
  line,
  columns,
  marksMismatch,
  isSelected,
  onSelect,
}: IDiscrepancyRowsProps<TLine>) => {
  const { t } = useTranslation('reconciliation');
  const formatBalance = useBalanceFormat();
  const { getParty, getMismatchedFields } = useLineLabels();
  const month = formatMonth(line.period.startDate);
  const { differences } = line;
  const pairs = [
    {
      field: EDiscrepancyField.Debit,
      stored: formatAmount(line.storedDebit),
      recomputed: formatAmount(line.recomputedDebit),
      difference: differences.debit,
    },
    {
      field: EDiscrepancyField.Credit,
      stored: formatAmount(line.storedCredit),
      recomputed: formatAmount(line.recomputedCredit),
      difference: differences.credit,
    },
    {
      field: EDiscrepancyField.Closing,
      stored: formatBalance(line.storedClosing),
      recomputed: formatBalance(line.recomputedClosing),
      difference: differences.closing,
    },
  ];
  const subject = (
    <>
      <GridCell>
        {onSelect ? (
          <button className={styles.rowButton} type="button">
            {month}
          </button>
        ) : (
          month
        )}
      </GridCell>
      <GridCell type="link">
        <AccountLink account={line.account} period={line.period} />
      </GridCell>
      <GridCell title={line.party?.name}>{getParty(line)}</GridCell>
      <GridCell className={styles.words}>{getMismatchedFields(line)}</GridCell>
    </>
  );

  return (
    <GridBody className={cn(onSelect && styles.clickableLine)} onClick={onSelect}>
      {pairs.map(({ field, stored, recomputed, difference }, index) => {
        const mark = cn(marksMismatch && line.mismatchedFields.includes(field) && styles.mismatch);
        return (
          <GridRow key={field} isSelected={isSelected}>
            {index === 0 ? subject : SUBJECT_COLUMNS.map((column) => <GridCell key={column} />)}
            <GridCell>{t(`lines.field.${field}`)}</GridCell>
            <GridCell className={mark} type="number">
              {stored}
            </GridCell>
            <GridCell className={mark} type="number">
              {recomputed}
            </GridCell>
            <GridCell className={mark} type="number">
              {formatAmount(difference)}
            </GridCell>
            {columns.map(({ name, render }) => (
              <GridCell key={name}>{index === 0 ? render(line) : null}</GridCell>
            ))}
          </GridRow>
        );
      })}
    </GridBody>
  );
};
