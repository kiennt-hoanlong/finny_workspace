import {
  ACCOUNTING_CURRENCY,
  EEntryImportColumn,
  EEntryImportFileIssueCode,
  ENTRY_IMPORT_MAX_ROWS,
  ENTRY_IMPORT_TEMPLATE_COLUMNS,
  IEntryImportFileIssue,
} from '@finny/shared';
import { isBrokenCell, IWorkbookSheet, TWorkbookCell } from '../../storage/workbook-reader';
import {
  IReadCell,
  readAmount,
  readDay,
  readText,
  readTextAsTyped,
  tidyText,
} from './entry-import-cells';

/** The cells of one side of a row; empty text for an empty cell. */
export interface IEntryImportSideCells {
  /** Of the old books (Circular 133). */
  misaAccountCode: string;
  /** Of Finny, when the file gives it. */
  accountCode: string;
  partyCode: string;
  fundSourceCode: string;
}

/** A cell that shows an error, or has a formula without what it comes to: nothing says what it is. */
export interface IEntryImportBrokenCell {
  column: EEntryImportColumn;
  /** The name of the column. */
  header: string;
  /** "#N/A"; empty for the formula. */
  error: string;
}

/** A row of the file, its cells read but nothing looked up yet. */
export interface IEntryImportRow {
  /** As Excel numbers it: the header is row 1. */
  rowNo: number;
  /** They read as empty below, which they are not: their document is left out. */
  brokenCells: IEntryImportBrokenCell[];
  documentDate: IReadCell;
  postingDate: IReadCell;
  dueDate: IReadCell;
  documentNumber: string;
  voucherTypeName: string;
  description: string;
  debit: IEntryImportSideCells;
  credit: IEntryImportSideCells;
  amount: IReadCell;
  /** Dong when the cell is empty ("Để trống là đồng Việt Nam"). */
  currencyCode: string;
  /** Whether the file says so itself. */
  isCurrencyGiven: boolean;
  foreignAmount: IReadCell;
  departmentCode: string;
  expenseItemName: string;
}

export type TEntryImportFile =
  { rows: IEntryImportRow[]; issue: null } | { rows: null; issue: IEntryImportFileIssue };

/** The payroll template marks its required columns with `*`, and so does this one. */
const normalizeHeader = (text: string): string =>
  tidyText(text)
    .replace(/\s*\*$/, '')
    .toLocaleLowerCase('vi');

const TEMPLATE_COLUMN_BY_HEADER = new Map(
  ENTRY_IMPORT_TEMPLATE_COLUMNS.map((column) => [normalizeHeader(column.header), column]),
);

type TColumnPlaces = ReadonlyMap<EEntryImportColumn, number>;

type TPlacedColumns =
  { places: TColumnPlaces; issue: null } | { places: null; issue: IEntryImportFileIssue };

/**
 * Where each column stands, by its name: the user may move columns and keep others beside them, the
 * "Tỷ giá" of the first template and the "Lỗi" of an error file among them.
 */
const placeColumns = (header: readonly TWorkbookCell[]): TPlacedColumns => {
  const places = new Map<EEntryImportColumn, number>();
  for (const [index, cell] of header.entries()) {
    const known = TEMPLATE_COLUMN_BY_HEADER.get(normalizeHeader(readText(cell)));
    if (known === undefined) continue;
    if (places.has(known.column)) {
      const issue = {
        code: EEntryImportFileIssueCode.ColumnRepeated,
        params: { column: known.header },
      };
      return { places: null, issue };
    }
    places.set(known.column, index);
  }
  const columns = ENTRY_IMPORT_TEMPLATE_COLUMNS.filter(
    ({ column, mayBeMissing = false }) => !mayBeMissing && !places.has(column),
  ).map(({ header: name }) => name);
  return columns.length === 0
    ? { places, issue: null }
    : {
        places: null,
        issue: { code: EEntryImportFileIssueCode.ColumnsMissing, params: { columns } },
      };
};

type TCellOf = (column: EEntryImportColumn) => TWorkbookCell | undefined;

const findBrokenCells = (cellOf: TCellOf): IEntryImportBrokenCell[] =>
  ENTRY_IMPORT_TEMPLATE_COLUMNS.flatMap(({ column, header }) => {
    const cell = cellOf(column);
    return isBrokenCell(cell) ? [{ column, header, error: cell.error }] : [];
  });

const readRow = (rowNo: number, cellOf: TCellOf): IEntryImportRow => {
  const textOf = (column: EEntryImportColumn): string => readText(cellOf(column));
  const currencyCode = textOf(EEntryImportColumn.Currency).toUpperCase();
  return {
    rowNo,
    brokenCells: findBrokenCells(cellOf),
    documentDate: readDay(cellOf(EEntryImportColumn.DocumentDate)),
    postingDate: readDay(cellOf(EEntryImportColumn.PostingDate)),
    dueDate: readDay(cellOf(EEntryImportColumn.DueDate)),
    documentNumber: readTextAsTyped(cellOf(EEntryImportColumn.DocumentNumber)),
    voucherTypeName: textOf(EEntryImportColumn.VoucherType),
    description: textOf(EEntryImportColumn.Description),
    debit: {
      misaAccountCode: textOf(EEntryImportColumn.MisaDebitAccount),
      accountCode: textOf(EEntryImportColumn.DebitAccount),
      partyCode: textOf(EEntryImportColumn.DebitParty),
      fundSourceCode: textOf(EEntryImportColumn.DebitFundSource),
    },
    credit: {
      misaAccountCode: textOf(EEntryImportColumn.MisaCreditAccount),
      accountCode: textOf(EEntryImportColumn.CreditAccount),
      partyCode: textOf(EEntryImportColumn.CreditParty),
      fundSourceCode: textOf(EEntryImportColumn.CreditFundSource),
    },
    amount: readAmount(cellOf(EEntryImportColumn.Amount)),
    currencyCode: currencyCode === '' ? ACCOUNTING_CURRENCY : currencyCode,
    isCurrencyGiven: currencyCode !== '',
    foreignAmount: readAmount(cellOf(EEntryImportColumn.ForeignAmount)),
    departmentCode: textOf(EEntryImportColumn.Department),
    expenseItemName: textOf(EEntryImportColumn.ExpenseItem),
  };
};

const refuse = (
  code: EEntryImportFileIssueCode,
  params: IEntryImportFileIssue['params'] = {},
): TEntryImportFile => ({ rows: null, issue: { code, params } });

/**
 * What the reader is asked to hand over: the most a file may have, and room for the rows that turn
 * out to be empty ones, such as a row number filled down past the last document.
 */
export const ENTRY_IMPORT_ROWS_READ = 5 * ENTRY_IMPORT_MAX_ROWS;

/**
 * The rows of a file with anything in a column of the template, or why nothing of it is taken in
 * (UC 4.17 2a). A row that has something in other columns only, such as a row number filled down, is
 * an empty one.
 */
export const readEntryImportRows = (sheets: readonly IWorkbookSheet[]): TEntryImportFile => {
  const [sheet] = sheets;
  if (sheet === undefined || sheets.length !== 1) {
    return refuse(EEntryImportFileIssueCode.NotOneSheet);
  }
  if (sheet.rows === null) {
    return refuse(EEntryImportFileIssueCode.TooManyRows, { rowCount: sheet.filledRowCount - 1 });
  }
  const [header = [], ...body] = sheet.rows;
  const { places, issue } = placeColumns(header);
  if (places === null) {
    return { rows: null, issue };
  }
  const indexes = [...places.values()];
  const filled = body
    .map((cells, index) => ({ cells, rowNo: index + 2 }))
    .filter(({ cells }) =>
      indexes.some((index) => isBrokenCell(cells[index]) || readText(cells[index]) !== ''),
    );
  if (filled.length === 0) {
    return refuse(EEntryImportFileIssueCode.NoRows);
  }
  if (filled.length > ENTRY_IMPORT_MAX_ROWS) {
    return refuse(EEntryImportFileIssueCode.TooManyRows, { rowCount: filled.length });
  }
  const rows = filled.map(({ cells, rowNo }) =>
    readRow(rowNo, (column) => cells[places.get(column) ?? -1]),
  );
  return { rows, issue: null };
};
