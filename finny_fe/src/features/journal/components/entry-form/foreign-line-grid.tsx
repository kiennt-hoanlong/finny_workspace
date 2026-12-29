import { useId, useState } from 'react';

import { JOURNAL_LINE_DESCRIPTION_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  cn,
  DataGrid,
  Field,
  FieldLabel,
  formatVnNumber,
  GridBody,
  GridCell,
  GridFoot,
  GridHead,
  GridHeaderCell,
  GridRow,
  Input,
  sumBy,
} from '@mindra-ui';

import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '../pickers';
import { DetailPanel } from './detail-panel';
import styles from './entry-lines.module.css';
import { ForeignLineRow } from './foreign-line-row';
import { getLineUsage } from './line-usage';

import type { TEntryLinesApi } from './use-entry-lines';
import type { IEntryPreviewView } from './use-entry-preview';
import type { TForeignLinesApi } from './use-foreign-lines';
import type { ILineCatalogs } from './use-line-catalogs';

/** Columns of the table, the one of the row actions included. */
const COLUMN_COUNT = 14;
/** Columns after the two totals, which "Chênh lệch Nợ Có" runs across. */
const DIFFERENCE_SPAN = COLUMN_COUNT - 8;
/** "Chi tiết dòng" to "Tỷ giá": the cells of the total row before the totals. */
const BEFORE_TOTALS_SPAN = 4;

const HEADERS = [
  ['entryForm.lines.account', 'text'],
  ['entryForm.foreign.lineDetail', 'text'],
  ['entryForm.foreign.foreignAmount', 'number'],
  ['entryForm.foreign.rateType', 'text'],
  ['entryForm.foreign.rate', 'number'],
  ['entryForm.lines.debit', 'number'],
  ['entryForm.lines.credit', 'number'],
  ['entryForm.foreign.cashFlow', 'text'],
  ['entryForm.lines.employee', 'text'],
  ['entryForm.lines.fundSource', 'text'],
  ['entryForm.lines.dueDate', 'text'],
  ['entryForm.lines.contraAccount', 'text'],
] as const;

/** What the account of a row asks that the row has no column for (D10). */
const DETAIL_BOXES = ['partner', 'department', 'expenseItem'] as const;

interface IForeignLineGridProps {
  lines: TEntryLinesApi;
  foreign: TForeignLinesApi;
  catalogs: ILineCatalogs;
  foreignDigits: number;
  preview: IEntryPreviewView;
  invalidRows: number[];
}

/**
 * The table of "Từng dòng" in a foreign currency (Figma 739:58340): foreign amount, rate type and
 * rate of each line, its dong worked out; partner, department and expense item in the detail.
 */
export const ForeignLineGrid = ({
  lines,
  foreign,
  catalogs,
  foreignDigits,
  preview,
  invalidRows,
}: IForeignLineGridProps) => {
  const { t } = useTranslation('journal');
  const detailId = useId();
  const { findAccount } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const [openKey, setOpenKey] = useState<string | null>(null);

  const debit = sumBy(lines.values, (line) => line.debit ?? 0);
  const credit = sumBy(lines.values, (line) => line.credit ?? 0);
  const difference = Math.abs(debit - credit);
  const getCashFlowText = (row: number): string => {
    const note = preview.cashFlowNotes.find((item) => item.row === row);
    if (!note) return '';
    return note.indicator
      ? `${note.indicator.code} ${note.indicator.name}`
      : t('entryForm.foreign.unclassified');
  };
  const isUnclassified = (row: number): boolean =>
    preview.cashFlowNotes.some((item) => item.row === row && item.indicator === null);

  return (
    <DataGrid aria-label={t('entryForm.lines.title')}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('entryForm.lines.line')}</GridHeaderCell>
          {HEADERS.map(([key, type]) => (
            <GridHeaderCell key={key} type={type}>
              {t(key)}
            </GridHeaderCell>
          ))}
          <GridHeaderCell aria-label={t('entryForm.lines.actions')} />
        </GridRow>
      </GridHead>
      <GridBody>
        {lines.values.flatMap((line, index) => {
          const key = lines.keys[index] ?? String(index);
          const isDetailOpen = openKey === key;
          const account = findAccount(line.account?.id ?? null);
          const usage = getLineUsage(account);
          const row = (
            <ForeignLineRow
              key={key}
              account={account}
              cashFlowText={getCashFlowText(index)}
              catalogs={catalogs}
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
            />
          );
          if (!isDetailOpen) return [row];
          return [
            row,
            <GridRow key={`${key}-detail`}>
              <GridCell colSpan={COLUMN_COUNT}>
                <div className={styles.sides}>
                  <DetailPanel
                    boxes={DETAIL_BOXES.filter((box) => usage[box])}
                    catalogs={catalogs}
                    onChange={(patch) => lines.change(index, patch)}
                    onPartnerChange={(partner) => lines.changePartner(index, partner)}
                    title={t('entryForm.foreign.detailTitle', { lineNo: index + 1 })}
                    values={line}
                  />
                  <Field>
                    <FieldLabel htmlFor={detailId}>
                      {t('entryForm.lines.lineDescription')}
                    </FieldLabel>
                    <Input
                      id={detailId}
                      maxLength={JOURNAL_LINE_DESCRIPTION_MAX_LENGTH}
                      onChange={(event) => lines.change(index, { description: event.target.value })}
                      value={line.description}
                    />
                  </Field>
                </div>
              </GridCell>
            </GridRow>,
          ];
        })}
      </GridBody>
      <GridFoot>
        <GridRow>
          <GridCell />
          <GridCell>{t('entryForm.lines.total')}</GridCell>
          <GridCell colSpan={BEFORE_TOTALS_SPAN} />
          <GridCell type="total">{formatVnNumber(debit, 0)}</GridCell>
          <GridCell type="total">{formatVnNumber(credit, 0)}</GridCell>
          <GridCell className={cn(difference !== 0 && styles.unbalanced)} colSpan={DIFFERENCE_SPAN}>
            {t('entryForm.lines.difference', { amount: formatVnNumber(difference, 0) })}
          </GridCell>
        </GridRow>
      </GridFoot>
    </DataGrid>
  );
};
