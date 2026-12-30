import { ENTRY_IMPORT_TEMPLATE_COLUMNS } from '@finny/shared';

import { headerCell, textCell } from '@/lib';

import { composeSkippedSentences } from './sentences';

import type { IEntryImportErrorFile } from '@finny/shared';
import type { TFunction } from 'i18next';

import type { TWorkbookSheet } from '@/lib';

import type { IRowSentence } from './types';

type TWorkbookCell = TWorkbookSheet['data'][number][number];

/** Widths of the columns, in characters: those of the template, then "Lỗi". */
const CELL_WIDTH = 20;
const FAULT_WIDTH = 80;

/** The headers of the template, so that the file corrected can be taken in as it is. */
const toHeaderCell = ({ header, isRequired }: (typeof ENTRY_IMPORT_TEMPLATE_COLUMNS)[number]) =>
  headerCell(isRequired ? `${header}*` : header);

const toCell = (value: string | number | null): TWorkbookCell =>
  typeof value === 'number' ? { value, type: Number } : textCell(value);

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
  return [
    {
      sheet: t('errorFile.sheet'),
      stickyRowsCount: 1,
      columns: [
        ...ENTRY_IMPORT_TEMPLATE_COLUMNS.map(() => ({ width: CELL_WIDTH })),
        { width: FAULT_WIDTH },
      ],
      data: [
        [...ENTRY_IMPORT_TEMPLATE_COLUMNS.map(toHeaderCell), headerCell(t('errorFile.column'))],
        ...rows.map(({ rowNo, cells }) => [
          ...cells.map(toCell),
          { value: faults.get(rowNo)?.join('\n'), type: String, wrap: true },
        ]),
      ],
    },
  ];
};
