import { useState } from 'react';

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

import { EntryMarksRow, useRowGaps } from '../entry-marks';
import { POSTING_ACCOUNT_FILTER, useAccountOptions } from '../pickers';
import { EntryLineRow } from './entry-line-row';
import styles from './entry-lines.module.css';
import { LineDescriptionField } from './line-description-field';
import { getLineTotals } from './line-totals';
import { getShownBoxes, isProjectCost } from './line-usage';
import { ProjectFields } from './project-fields';
import { showRowDetail } from './show-on-screen';
import { useRowOnEnter } from './use-row-on-enter';

import type { TEntryLinesApi } from './use-entry-lines';
import type { IEntryPreviewView } from './use-entry-preview';
import type { ILineCatalogs } from './use-line-catalogs';
import type { TLinePartnersApi } from './use-line-partners';

/** Columns of the table, the one of the row actions included. */
const COLUMN_COUNT = 12;
/** Columns after the two totals, which "Chênh lệch Nợ Có" runs across. */
const DIFFERENCE_SPAN = COLUMN_COUNT - 4;

const HEADERS = [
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

interface ILineModeGridProps {
  lines: TEntryLinesApi;
  partners: TLinePartnersApi;
  catalogs: ILineCatalogs;
  contraTexts: IEntryPreviewView['contraTexts'];
  invalidRows: number[];
}

/**
 * The table of "Từng dòng" (Figma 736:290155): one account and one amount a row, the totals and
 * their difference under the rows (red when not 0).
 */
export const LineModeGrid = ({
  lines,
  partners,
  catalogs,
  contraTexts,
  invalidRows,
}: ILineModeGridProps) => {
  const { t } = useTranslation('journal');
  const { findAccount } = useAccountOptions(POSTING_ACCOUNT_FILTER);
  const gapsOf = useRowGaps();
  const [openKey, setOpenKey] = useState<string | null>(null);
  const rowOnEnter = useRowOnEnter(lines.values.length, lines.addOnEnter);

  const { debit, credit, difference } = getLineTotals(lines.values);

  return (
    <DataGrid aria-label={t('entryForm.lines.title')}>
      <GridHead>
        <GridRow>
          <GridHeaderCell>{t('entryForm.lines.line')}</GridHeaderCell>
          {HEADERS.map((column) => (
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
      <GridBody {...rowOnEnter}>
        {lines.values.flatMap((line, index) => {
          const key = lines.keys[index] ?? String(index);
          const isDetailOpen = openKey === key;
          const account = findAccount(line.account?.id ?? null);
          const row = (
            <EntryLineRow
              key={key}
              catalogs={catalogs}
              contraAccountText={contraTexts[index] ?? ''}
              index={index}
              isDetailOpen={isDetailOpen}
              isInvalid={invalidRows.includes(index)}
              line={line}
              lines={lines}
              onProjectCost={() => setOpenKey(key)}
              onToggleDetail={() => setOpenKey(isDetailOpen ? null : key)}
              usage={getShownBoxes(line.account, account, line.saved)}
              onAccountChange={(chosen) => {
                lines.changeAccount(index, chosen);
                partners.followAccount(line.partner, chosen);
              }}
              partnerBox={partners.getBox(account, (partner) =>
                lines.changePartner(index, partner),
              )}
            />
          );
          const marks = (
            <EntryMarksRow key={`${key}-marks`} gaps={gapsOf(line.id)} span={COLUMN_COUNT} />
          );
          if (!isDetailOpen) return [row, marks];
          return [
            row,
            marks,
            <GridRow key={`${key}-detail`}>
              <GridCell colSpan={COLUMN_COUNT}>
                <div ref={showRowDetail} className={styles.detail}>
                  {isProjectCost(line.expenseItem) ? (
                    <ProjectFields
                      onChange={(patch) => lines.change(index, patch)}
                      projects={catalogs.projects}
                      values={line}
                    />
                  ) : null}
                  <LineDescriptionField
                    onChange={(description) => lines.change(index, { description })}
                    value={line.description}
                  />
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
          <GridCell type="total">{formatVnNumber(debit, 0)}</GridCell>
          <GridCell type="total">{formatVnNumber(credit, 0)}</GridCell>
          <GridCell
            className={cn(difference !== 0n && styles.unbalanced)}
            colSpan={DIFFERENCE_SPAN}
          >
            {t('entryForm.lines.difference', { amount: formatVnNumber(difference, 0) })}
          </GridCell>
        </GridRow>
      </GridFoot>
    </DataGrid>
  );
};
