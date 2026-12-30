import { guardFormula, headerCell, typedTextCell } from './workbook';

import type { Cell } from 'write-excel-file/browser';

import type { TWorkbookSheet } from './workbook';

/** A column of the file of the user, under the header it has there. */
export interface IErrorFileColumn<TKey extends string> {
  key: TKey;
  header: string;
  /** In characters. */
  width?: number;
  /** Holds amounts. A code is none, though Excel may hold its digits as a number. */
  isAmount?: boolean;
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
/** With the part of a dong that has the row left out. */
const FRACTION_FORMAT = '#,##0.######';
/** A formula such as `=C2*8%` may leave this much behind: the import takes it for a whole amount. */
const FLOAT_NOISE = 1e-6;

const isWhole = (value: number): boolean => Math.abs(value - Math.round(value)) < FLOAT_NOISE;

const toCell = (value: TErrorFileCell | undefined): Cell => {
  if (typeof value === 'number') return { value, type: Number };
  if (typeof value === 'boolean') return { value, type: Boolean };
  return typedTextCell(value);
};

/**
 * Never in the "Text" format, empty or with a text in it: Excel would keep as a text whatever amount
 * or formula is typed over it, and the import would leave the row out again.
 */
const toAmountCell = (value: TErrorFileCell | undefined): Cell => {
  if (typeof value === 'number') {
    return { value, type: Number, format: isWhole(value) ? AMOUNT_FORMAT : FRACTION_FORMAT };
  }
  if (typeof value === 'string' && value !== '')
    return { value: guardFormula(value), type: String };
  return typeof value === 'boolean' ? toCell(value) : { type: Number, format: AMOUNT_FORMAT };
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
        ...columns.map(({ key, isAmount }) => (isAmount ? toAmountCell : toCell)(cells[key])),
        { value: errors.join('\n'), type: String, wrap: true },
      ]),
    ],
  },
];

/** Named after the file the rows are from: the user has several of them at hand. */
export const getErrorFileName = (fileName: string): string =>
  `Dong-loi-${fileName.replace(/\.xlsx$/i, '')}.xlsx`;
