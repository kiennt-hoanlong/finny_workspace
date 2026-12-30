import { headerCell, typedTextCell } from './workbook';

import type { Cell } from 'write-excel-file/browser';

import type { TWorkbookSheet } from './workbook';

/** A column of the file of the user, under the header it has there. */
export interface IErrorFileColumn<TKey extends string> {
  key: TKey;
  header: string;
  /** In characters. */
  width?: number;
}

/** A cell as the file of the user has it: a number stays a number, for the user to go on with. */
export type TErrorFileCell = string | number | boolean | null;

/** A row left out of an import. */
export interface IErrorFileRow<TKey extends string> {
  cells: Partial<Record<TKey, TErrorFileCell>>;
  /** What is wrong with it, a sentence each. */
  errors: string[];
}

interface IErrorFile<TKey extends string> {
  sheetName: string;
  columns: readonly IErrorFileColumn<TKey>[];
  /** Header of the column added at the end. */
  errorHeader: string;
  rows: readonly IErrorFileRow<TKey>[];
}

const COLUMN_WIDTH = 18;
const ERROR_COLUMN_WIDTH = 80;

const AMOUNT_FORMAT = '#,##0';

const toCell = (value: TErrorFileCell | undefined): Cell => {
  if (typeof value === 'number') return { value, type: Number, format: AMOUNT_FORMAT };
  if (typeof value === 'boolean') return { value, type: Boolean };
  return typedTextCell(value);
};

/**
 * "Tải tệp lỗi" of an import of FIN-13: the rows left out, in the columns of the template they were
 * read with, then one column that says what is wrong. Corrected, it is imported as it is: a column
 * an import does not know is passed over.
 */
export const buildErrorRowsWorkbook = <TKey extends string>({
  sheetName,
  columns,
  errorHeader,
  rows,
}: IErrorFile<TKey>): TWorkbookSheet[] => [
  {
    sheet: sheetName,
    stickyRowsCount: 1,
    columns: [
      ...columns.map(({ width = COLUMN_WIDTH }) => ({ width })),
      { width: ERROR_COLUMN_WIDTH },
    ],
    data: [
      [...columns.map(({ header }) => headerCell(header)), headerCell(errorHeader)],
      ...rows.map(({ cells, errors }) => [
        ...columns.map(({ key }) => toCell(cells[key])),
        { value: errors.join('\n'), type: String, wrap: true },
      ]),
    ],
  },
];

/** Named after the file the rows are from: the user has several of them at hand. */
export const getErrorFileName = (fileName: string): string =>
  `Dong-loi-${fileName.replace(/\.xlsx$/i, '')}.xlsx`;
