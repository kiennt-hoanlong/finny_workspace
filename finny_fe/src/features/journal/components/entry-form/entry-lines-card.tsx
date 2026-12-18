import { useId, useState } from 'react';

import { JOURNAL_DESCRIPTION_MAX_LENGTH } from '@finny/shared';
import { useTranslation } from 'react-i18next';

import {
  Button,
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
import { EntryCard } from './entry-card';
import { EntryLineRow } from './entry-line-row';
import styles from './entry-lines.module.css';
import { getLineUsage } from './line-usage';
import { useLineCatalogs } from './use-line-catalogs';

import type { IAccountingLookups } from '@finny/shared';

import type { IEntryFormReport } from './use-entry-form-report';
import type { TEntryLinesApi } from './use-entry-lines';
import type { IEntryPreviewView } from './use-entry-preview';

/** Columns of the table, the one of the row actions included. */
const COLUMN_COUNT = 12;
/** Columns after the two totals, which "Chênh lệch Nợ Có" runs across. */
const DIFFERENCE_SPAN = COLUMN_COUNT - 4;

interface IEntryLinesCardProps {
  lines: TEntryLinesApi;
  lookups: IAccountingLookups;
  currencyCode: string;
  preview: IEntryPreviewView;
  report: Pick<IEntryFormReport, 'invalidRows' | 'lineTexts'>;
}

/**
 * Card "Các dòng Nợ Có" of design 4.2, typed "Từng dòng": one account and one amount a row, the
 * totals and their difference under the rows (red when not 0), then "Thêm dòng".
 */
export const EntryLinesCard = ({
  lines,
  lookups,
  currencyCode,
  preview,
  report,
}: IEntryLinesCardProps) => {
  const { t } = useTranslation('journal');
  const detailId = useId();
  const { findAccount } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const catalogs = useLineCatalogs(lookups, currencyCode);
  const [openKey, setOpenKey] = useState<string | null>(null);

  const debit = sumBy(lines.values, (line) => line.debit ?? 0);
  const credit = sumBy(lines.values, (line) => line.credit ?? 0);
  const difference = Math.abs(debit - credit);
  const headers = [
    'account',
    'debit',
    'credit',
    'partner',
    'department',
    'expenseItem',
    'employee',
    'fundSource',
    'dueDate',
    'contraAccount',
  ] as const;

  return (
    <EntryCard title={t('entryForm.lines.title')}>
      <div className={styles.body}>
        <div className={styles.table}>
          <DataGrid aria-label={t('entryForm.lines.title')}>
            <GridHead>
              <GridRow>
                <GridHeaderCell>{t('entryForm.lines.line')}</GridHeaderCell>
                {headers.map((column) => (
                  <GridHeaderCell
                    key={column}
                    type={column === 'debit' || column === 'credit' ? 'number' : 'text'}
                  >
                    {t(`entryForm.lines.${column}`)}
                  </GridHeaderCell>
                ))}
                <GridHeaderCell aria-label={t('entryForm.lines.actions')} />
              </GridRow>
            </GridHead>
            <GridBody>
              {lines.values.flatMap((line, index) => {
                const key = lines.keys[index] ?? String(index);
                const isDetailOpen = openKey === key;
                const row = (
                  <EntryLineRow
                    key={key}
                    catalogs={catalogs}
                    contraAccountText={preview.contraTexts[index] ?? ''}
                    index={index}
                    isDetailOpen={isDetailOpen}
                    isInvalid={report.invalidRows.includes(index)}
                    line={line}
                    lines={lines}
                    onToggleDetail={() => setOpenKey(isDetailOpen ? null : key)}
                    usage={getLineUsage(findAccount(line.account?.id ?? null))}
                  />
                );
                if (!isDetailOpen) return [row];
                return [
                  row,
                  <GridRow key={`${key}-detail`}>
                    <GridCell colSpan={COLUMN_COUNT}>
                      <Field className={styles.detail}>
                        <FieldLabel htmlFor={detailId}>
                          {t('entryForm.lines.lineDescription')}
                        </FieldLabel>
                        <Input
                          id={detailId}
                          maxLength={JOURNAL_DESCRIPTION_MAX_LENGTH}
                          value={line.description}
                          onChange={(event) =>
                            lines.change(index, { description: event.target.value })
                          }
                        />
                      </Field>
                    </GridCell>
                  </GridRow>,
                ];
              })}
            </GridBody>
            <GridFoot>
              <GridRow>
                <GridCell />
                <GridCell>{t('entryForm.lines.total')}</GridCell>
                <GridCell type="total">{formatVnNumber(debit, 0)}</GridCell>
                <GridCell type="total">{formatVnNumber(credit, 0)}</GridCell>
                <GridCell
                  className={cn(difference !== 0 && styles.unbalanced)}
                  colSpan={DIFFERENCE_SPAN}
                >
                  {t('entryForm.lines.difference', { amount: formatVnNumber(difference, 0) })}
                </GridCell>
              </GridRow>
            </GridFoot>
          </DataGrid>
        </div>
        <div className={styles.after}>
          <Button onClick={lines.add} size="sm" variant="outline">
            {t('entryForm.lines.add')}
          </Button>
          {report.lineTexts.length > 0 ? (
            <ul className={cn(styles.problems, 'mindra-text-xs-regular')} role="alert">
              {report.lineTexts.map((text) => (
                <li key={text}>{text}</li>
              ))}
            </ul>
          ) : null}
          {preview.cashFlowNotes.length > 0 ? (
            <ul className={cn(styles.notes, 'mindra-text-xs-regular')}>
              {preview.cashFlowNotes.map(({ row, indicator }) => (
                <li key={row}>
                  {indicator
                    ? t('entryForm.lines.cashFlow', {
                        lineNo: row + 1,
                        account: lines.values[row]?.account?.code ?? '',
                        indicator: `${indicator.code} ${indicator.name}`,
                      })
                    : t('entryForm.lines.cashFlowUnclassified', {
                        lineNo: row + 1,
                        account: lines.values[row]?.account?.code ?? '',
                      })}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      </div>
    </EntryCard>
  );
};
