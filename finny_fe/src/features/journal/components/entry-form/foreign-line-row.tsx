import { EEntrySide } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import { cn, GridCell, GridNumberEditCell, GridRow } from '@mindra-ui';

import styles from './entry-lines.module.css';
import { getRateTypes } from './foreign-line';
import { DongCell, OffCell, RateTypeCell } from './foreign-line-cells';
import { AccountCell } from './line-cells';
import { LineActionsCell, LineTailCells } from './line-row-parts';
import { getLineUsage } from './line-usage';

import type { IAccountView } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TEntryLineFormValues } from '../../form-schemas';
import type { TEntryLinesApi } from './use-entry-lines';
import type { TForeignLinesApi } from './use-foreign-lines';
import type { ILineCatalogs } from './use-line-catalogs';

/** Digits of a rate with decimals: "Ghi sổ" brings an average (route 1.8). Typed rates are whole. */
const RATE_DIGITS = 2;

const getRateDigits = (rate: number | null): number =>
  rate === null || Number.isInteger(rate) ? 0 : RATE_DIGITS;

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
  /** Digits after the decimal mark of the currency of the entry: 2 for USD, 0 for KRW. */
  foreignDigits: number;
  contraAccountText: string;
  cashFlowText: string;
  /** The server found no indicator for the line: "Chưa phân loại". */
  isUnclassified: boolean;
  isInvalid: boolean;
  isDetailOpen: boolean;
  onToggleDetail: () => void;
}

/**
 * One row of the table of an entry in a foreign currency (Figma 739:58340). A line whose account
 * tracks the currency takes its foreign amount, rate type and rate, and its dong follows; the
 * others are typed in dong, their foreign boxes grey.
 */
export const ForeignLineRow = ({
  index,
  line,
  account,
  catalogs,
  lines,
  foreign,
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
  const isForeign = line.rateType !== null;
  const summary = getLineSummary(t, line);

  return (
    <GridRow className={cn(isInvalid && styles.invalid)}>
      <GridCell>{lineNo}</GridCell>
      <AccountCell
        label={name(t('entryForm.lines.account'))}
        onChange={(chosen) => lines.changeAccount(index, chosen)}
        value={line.account}
      />
      <GridCell className={styles.summary} title={summary}>
        {summary}
      </GridCell>
      {isForeign ? (
        <GridNumberEditCell
          fractionDigits={foreignDigits}
          label={name(t('entryForm.foreign.foreignAmount'))}
          onCommit={(amount) => foreign.changeAmount(index, amount)}
          value={line.foreignAmount}
        />
      ) : (
        <OffCell />
      )}
      {isForeign ? (
        <RateTypeCell
          label={name(t('entryForm.foreign.rateType'))}
          onChange={(rateType) => foreign.changeRateType(index, rateType)}
          options={getRateTypes(account, line.side)}
          value={line.rateType}
        />
      ) : (
        <OffCell />
      )}
      {isForeign ? (
        <GridNumberEditCell
          fractionDigits={getRateDigits(line.lineExchangeRate)}
          label={name(t('entryForm.foreign.rate'))}
          onCommit={(rate) => foreign.changeRate(index, rate)}
          value={line.lineExchangeRate}
        />
      ) : (
        <OffCell />
      )}
      {isForeign ? (
        [EEntrySide.Debit, EEntrySide.Credit].map((side) => (
          <DongCell
            key={side}
            line={line}
            lineNo={lineNo}
            onSwitch={() => foreign.switchSide(index, side)}
            side={side}
          />
        ))
      ) : (
        <>
          <GridNumberEditCell
            label={name(t('entryForm.lines.debit'))}
            onCommit={(debit) => lines.change(index, { debit })}
            value={line.debit}
          />
          <GridNumberEditCell
            label={name(t('entryForm.lines.credit'))}
            onCommit={(credit) => lines.change(index, { credit })}
            value={line.credit}
          />
        </>
      )}
      <GridCell
        className={cn(styles.summary, isUnclassified && styles.unclassified)}
        title={cashFlowText}
      >
        {cashFlowText}
      </GridCell>
      <LineTailCells
        catalogs={catalogs}
        index={index}
        line={line}
        lines={lines}
        onFundSourceChange={(fundSource) => foreign.changeFundSource(index, fundSource)}
        usage={getLineUsage(account)}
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
