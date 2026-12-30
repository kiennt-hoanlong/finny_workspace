import { EEntryImportColumn, ENTRY_IMPORT_TEMPLATE_COLUMNS } from '@finny/shared';

import { buildErrorRowsWorkbook } from '@/lib';

import { composeSkippedSentences } from './sentences';

import type { IEntryImportErrorFile } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TWorkbookSheet } from '@/lib';

import type { IRowSentence } from './types';

const AMOUNT_COLUMNS: readonly EEntryImportColumn[] = [
  EEntryImportColumn.Amount,
  EEntryImportColumn.ForeignAmount,
];

/** The headers of the template, so that the file corrected can be taken in as it is. */
const COLUMNS = ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ column, header, isRequired }) => ({
  key: column,
  header: isRequired ? `${header}*` : header,
  isAmount: AMOUNT_COLUMNS.includes(column),
}));

/** The cells come in the order of the template. */
const toNamedCells = (cells: IEntryImportErrorFile['rows'][number]['cells']) =>
  Object.fromEntries(COLUMNS.map(({ key }, index) => [key, cells[index]]));

const groupByRow = (sentences: readonly IRowSentence[]): Map<number, string[]> => {
  const byRow = new Map<number, string[]>();
  sentences.forEach(({ rowNo, text }) => byRow.set(rowNo, [...(byRow.get(rowNo) ?? []), text]));
  return byRow;
};

/**
 * "Tải tệp lỗi" (UC 4.17 bước 3): every row of the documents left out, to correct and take in
 * again, with what is wrong with it in a last column "Lỗi", one sentence a line. The rows that sit
 * in such a document with nothing wrong of their own have none.
 */
export const buildErrorWorkbook = (
  { rows, skipped }: IEntryImportErrorFile,
  t: TFunction<'entryImport'>,
): TWorkbookSheet[] => {
  const faults = groupByRow(composeSkippedSentences(skipped, t));
  return buildErrorRowsWorkbook({
    sheetName: t('errorFile.sheet'),
    columns: COLUMNS,
    errorHeader: t('errorFile.column'),
    rows: rows.map(({ rowNo, cells }) => ({
      cells: toNamedCells(cells),
      errors: faults.get(rowNo) ?? [],
    })),
  });
};
