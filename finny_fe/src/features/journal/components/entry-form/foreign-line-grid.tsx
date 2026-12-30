import { Fragment, useState } from 'react';

import { useTranslation } from 'react-i18next';

import {
  cn,
  DataGrid,
  formatVnNumber,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
} from '@mindra-ui';

import { EntryMarksRow, useRowMarks } from '../entry-marks';
import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '../pickers';
import { formatIndicator } from './cash-flow-choice';
import styles from './entry-lines.module.css';
import { isForeignLine } from './foreign-line';
import { ForeignLineDetail } from './foreign-line-detail';
import { ForeignLineRow } from './foreign-line-row';
import { getLineTotals } from './line-totals';
import { useRowOnEnter } from './use-row-on-enter';

import type { TEntryLinesApi } from './use-entry-lines';
import type { IEntryPreviewView } from './use-entry-preview';
import type { TForeignLinesApi } from './use-foreign-lines';
import type { ILineCatalogs } from './use-line-catalogs';
import type { TLinePartnersApi } from './use-line-partners';

/** "Chi tiết dòng" to "Tỷ giá": the cells of the total row before the totals. */
const BEFORE_TOTALS_SPAN = 4;
/** "Dòng" to "Phát sinh Có": the columns before the ones "Chênh lệch Nợ Có" runs across. */
const COLUMNS_TO_TOTALS = 8;
const CASH_FLOW_KEY = 'entryForm.foreign.cashFlow';

const HEADERS = [
  ['entryForm.lines.account', 'text'],
  ['entryForm.foreign.lineDetail', 'text'],
  ['entryForm.foreign.foreignAmount', 'number'],
  ['entryForm.foreign.rateType', 'text'],
  ['entryForm.foreign.rate', 'number'],
  ['entryForm.lines.debit', 'number'],
  ['entryForm.lines.credit', 'number'],
  [CASH_FLOW_KEY, 'text'],
  ['entryForm.lines.employee', 'text'],
  ['entryForm.lines.fundSource', 'text'],
  ['entryForm.lines.dueDate', 'text'],
  ['entryForm.lines.contraAccount', 'text'],
] as const;

interface IForeignLineGridProps {
  lines: TEntryLinesApi;
  foreign: TForeignLinesApi;
  partners: TLinePartnersApi;
  catalogs: ILineCatalogs;
  /** For the lines in dong alone: their fund sources hold dong. */
  dongCatalogs: ILineCatalogs;
  foreignDigits: number;
  preview: IEntryPreviewView;
  invalidRows: number[];
}

/**
 * The table of "Từng dòng" in a foreign currency (Figma 1665:212172): foreign amount, rate type and
 * rate of each line beside its dong; partner, department and expense item in the detail. Under a
 * line, what to check of it when it pays more than its fund source holds (UC 4.2, 5e).
 */
export const ForeignLineGrid = ({
  lines,
  foreign,
  partners,
  catalogs,
  dongCatalogs,
  foreignDigits,
  preview,
  invalidRows,
}: IForeignLineGridProps) => {
  const { t } = useTranslation('journal');
  const { findAccount } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const marksOf = useRowMarks();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const rowOnEnter = useRowOnEnter(lines.values.length, lines.addOnEnter);

  const { debit, credit, difference } = getLineTotals(lines.values);
  const { cashFlowNotes } = preview;
  const headers = cashFlowNotes ? HEADERS : HEADERS.filter(([key]) => key !== CASH_FLOW_KEY);
  // "Dòng" before them, the row actions after.
  const columnCount = headers.length + 2;
  /** Every indicator of the line: the sentences under the table tell the money of each. */
  const getCashFlowText = (row: number): string | null => {
    if (!cashFlowNotes) return null;
    const texts = cashFlowNotes
      .filter((note) => note.row === row)
      .map(({ indicator }) =>
        indicator ? formatIndicator(indicator) : t('entryForm.foreign.unclassified'),
      );
    return [...new Set(texts)].join('; ');
  };
  const isUnclassified = (row: number): boolean =>
    (cashFlowNotes ?? []).some((item) => item.row === row && item.indicator === null);

  return (
    <DataGrid aria-label={t('entryForm.lines.title')}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('entryForm.lines.line')}</GridHeaderCell>
          {headers.map(([key, type]) => (
            <GridHeaderCell key={key} type={type}>
              {t(key)}
            </GridHeaderCell>
          ))}
          <GridHeaderCell aria-label={t('entryForm.lines.actions')} />
        </GridRow>
      </GridHead>
      <GridBody {...rowOnEnter}>
        {lines.values.map((line, index) => {
          const key = lines.keys[index] ?? String(index);
          const isDetailOpen = openKey === key;
          const account = findAccount(line.account?.id ?? null);
          const rowCatalogs = isForeignLine(line, account) ? catalogs : dongCatalogs;
          const reminder = foreign.reminders[index];
          return (
            <Fragment key={key}>
              <ForeignLineRow
                account={account}
                cashFlowText={getCashFlowText(index)}
                catalogs={rowCatalogs}
                contraAccountText={preview.contraTexts[index] ?? ''}
                foreign={foreign}
                foreignDigits={foreignDigits}
                index={index}
                isDetailOpen={isDetailOpen}
                isInvalid={invalidRows.includes(index)}
                isUnclassified={isUnclassified(index)}
                line={line}
                lines={lines}
                onToggleDetail={() => setOpenKey(isDetailOpen ? null : key)}
                onAccountChange={(chosen) => {
                  foreign.changeAccount(index, chosen);
                  partners.followAccount(line.partner, chosen);
                }}
              />
              {reminder ? (
                <GridRow>
                  <GridCell className={styles.reminder} colSpan={columnCount}>
                    <span role="status">{reminder}</span>
                  </GridCell>
                </GridRow>
              ) : null}
              <EntryMarksRow marks={marksOf(line.id)} span={columnCount} />
              {isDetailOpen ? (
                <ForeignLineDetail
                  account={account}
                  catalogs={rowCatalogs}
                  index={index}
                  line={line}
                  lines={lines}
                  partners={partners}
                  span={columnCount}
                />
              ) : null}
            </Fragment>
          );
        })}
      </GridBody>
      <GridFoot>
        <GridRow>
          <GridCell />
          <GridCell>{t('entryForm.lines.total')}</GridCell>
          <GridCell colSpan={BEFORE_TOTALS_SPAN} />
          <GridCell type="total">{formatVnNumber(debit, 0)}</GridCell>
          <GridCell type="total">{formatVnNumber(credit, 0)}</GridCell>
          <GridCell
            className={cn(difference !== 0n && styles.unbalanced)}
            colSpan={columnCount - COLUMNS_TO_TOTALS}
          >
            {t('entryForm.lines.difference', { amount: formatVnNumber(difference, 0) })}
          </GridCell>
        </GridRow>
      </GridFoot>
    </DataGrid>
  );
};
