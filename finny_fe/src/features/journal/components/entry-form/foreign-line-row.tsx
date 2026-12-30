import { FOREIGN_AMOUNT_MAX_DIGITS, JOURNAL_AMOUNT_MAX_DIGITS } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, GridCell, GridDecimalEditCell, GridNumberEditCell, GridRow } from '@mindra-ui';

import styles from './entry-lines.module.css';
import { getLineRate, isForeignLine } from './foreign-line';
import { OffCell, RateCell, RateTypeCell } from './foreign-line-cells';
import { AccountCell } from './line-cells';
import { LineActionsCell, LineTailCells } from './line-row-parts';
import { getShownBoxes } from './line-usage';
import { NotDeductibleTag } from './not-deductible-tag';
import { useRefProblems } from './use-ref-problems';

import type { IAccountView } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TEntryLineFormValues } from '../../form-schemas';
import type { TEntryLinesApi } from './use-entry-lines';
import type { TForeignLinesApi } from './use-foreign-lines';
import type { ILineCatalogs } from './use-line-catalogs';

/**
 * "Chi tiết dòng" (design 4.2, USD): what the line is about, in a few words; its description when
 * it names nothing. The boxes themselves are in the detail of the row (D10).
 */
const getLineSummary = (t: TFunction<'journal'>, line: TEntryLineFormValues): string => {
  const parts = [
    line.partner &&
      t('entryForm.foreign.summary.partner', {
        value: `${line.partner.code} ${line.partner.name}`,
      }),
    line.department && t('entryForm.foreign.summary.department', { value: line.department.name }),
    line.expenseItem &&
      t('entryForm.foreign.summary.expenseItem', { value: line.expenseItem.name }),
    line.project && t('entryForm.foreign.summary.project', { value: line.project.name }),
    line.projectItem &&
      t('entryForm.foreign.summary.projectItem', { value: line.projectItem.name }),
    line.fundSource && t('entryForm.foreign.summary.fundSource', { value: line.fundSource.name }),
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(' · ') : line.description;
};

interface IForeignLineRowProps {
  index: number;
  line: TEntryLineFormValues;
  account: IAccountView | undefined;
  catalogs: ILineCatalogs;
  lines: TEntryLinesApi;
  foreign: TForeignLinesApi;
  onAccountChange: (account: IAccountView) => void;
  /** Digits after the decimal mark of the currency of the entry: 2 for USD, 0 for KRW. */
  foreignDigits: number;
  contraAccountText: string;
  /** `null`: the table has no column for it. */
  cashFlowText: string | null;
  /** The server found no indicator for the line: "Chưa phân loại". */
  isUnclassified: boolean;
  isInvalid: boolean;
  isDetailOpen: boolean;
  onToggleDetail: () => void;
}

/**
 * One row of the table of an entry in a foreign currency (Figma 1665:212172). A line whose account
 * tracks the currency takes its foreign amount and rate type beside its dong, and its rate follows;
 * the others are in dong alone, their foreign boxes blank.
 */
export const ForeignLineRow = ({
  index,
  line,
  account,
  catalogs,
  lines,
  foreign,
  onAccountChange,
  foreignDigits,
  contraAccountText,
  cashFlowText,
  isUnclassified,
  isInvalid,
  isDetailOpen,
  onToggleDetail,
}: IForeignLineRowProps) => {
  const { t } = useTranslation('journal');
  const lineNo = index + 1;
  const name = (column: string): string => t('entryForm.lines.cellOfLine', { column, lineNo });
  const isForeign = isForeignLine(line, account);
  const summary = getLineSummary(t, line);
  const usage = getShownBoxes(line.account, account, line.saved);
  const getProblem = useRefProblems(line, usage);

  return (
    <GridRow className={cn(isInvalid && styles.invalid)}>
      <GridCell>{lineNo}</GridCell>
      <AccountCell
        label={name(t('entryForm.lines.account'))}
        onChange={onAccountChange}
        problem={getProblem('account')}
        tag={catalogs.isNotDeductible(line) ? <NotDeductibleTag /> : null}
        value={line.account}
      />
      <GridCell className={styles.summary} title={summary}>
        {summary}
      </GridCell>
      {isForeign ? (
        <GridDecimalEditCell
          fractionDigits={foreignDigits}
          label={name(t('entryForm.foreign.foreignAmount'))}
          maxDigits={FOREIGN_AMOUNT_MAX_DIGITS}
          onCommit={(amount) => foreign.changeForeignAmount(index, amount)}
          value={line.foreignAmount}
        />
      ) : (
        <OffCell />
      )}
      {isForeign ? (
        <RateTypeCell
          label={name(t('entryForm.foreign.rateType'))}
          onChange={(rateType) => foreign.changeRateType(index, rateType)}
          value={line.rateType}
        />
      ) : (
        <OffCell />
      )}
      {isForeign ? <RateCell rate={getLineRate(line)} /> : <OffCell />}
      <GridNumberEditCell
        label={name(t('entryForm.lines.debit'))}
        maxDigits={JOURNAL_AMOUNT_MAX_DIGITS}
        onCommit={(debit) => foreign.changeDebit(index, debit)}
        value={line.debit}
      />
      <GridNumberEditCell
        label={name(t('entryForm.lines.credit'))}
        maxDigits={JOURNAL_AMOUNT_MAX_DIGITS}
        onCommit={(credit) => foreign.changeCredit(index, credit)}
        value={line.credit}
      />
      {cashFlowText === null ? null : (
        <GridCell
          className={cn(styles.summary, isUnclassified && styles.unclassified)}
          title={cashFlowText}
        >
          {cashFlowText}
        </GridCell>
      )}
      <LineTailCells
        catalogs={catalogs}
        index={index}
        line={line}
        lines={lines}
        onFundSourceChange={(fundSource) => foreign.changeFundSource(index, fundSource)}
        usage={usage}
      />
      <GridCell>{contraAccountText}</GridCell>
      <LineActionsCell
        index={index}
        isDetailOpen={isDetailOpen}
        lines={lines}
        onToggleDetail={onToggleDetail}
      />
    </GridRow>
  );
};
