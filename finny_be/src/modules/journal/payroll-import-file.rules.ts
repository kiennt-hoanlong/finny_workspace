import {
  EPayrollFileIssueCode,
  EPayrollImportColumn,
  IPayrollFileIssue,
  PAYROLL_IMPORT_MAX_ROWS,
} from '@finny/shared';
import { IWorkbookSheet, isBrokenCell } from '../../storage/workbook-reader';
import { readText, tidyText, TSheetCell } from './payroll-import-cells';
import { PAYROLL_TEMPLATE_COLUMNS } from './payroll-import-template';

type TSheetRow = readonly TSheetCell[];

/** A row under the header, its cells found by the names of the template. */
export interface IPayrollSheetRow {
  /** As Excel numbers it: the header is row 1. */
  lineNo: number;
  cellOf: (column: EPayrollImportColumn) => TSheetCell;
}

/** The rows of a file, or the one thing that keeps all of it from being taken in. */
export type TPayrollSheetReading =
  { rows: IPayrollSheetRow[]; issue: null } | { rows: null; issue: IPayrollFileIssue };

const refuse = (issue: IPayrollFileIssue): TPayrollSheetReading => ({ rows: null, issue });

const normalizeHeader = (text: string): string =>
  tidyText(text)
    .replace(/\s*\*$/, '')
    .toLocaleLowerCase('vi');

const COLUMN_BY_HEADER = new Map(
  PAYROLL_TEMPLATE_COLUMNS.flatMap(({ column, header, oldHeader = header }) => [
    [normalizeHeader(header), column] as const,
    [normalizeHeader(oldHeader), column] as const,
  ]),
);

/**
 * Where each column stands, by its name: the user may move columns, or add their own. `repeated`:
 * the ones two cells of the header name.
 */
const placeColumns = (header: TSheetRow) => {
  const places = new Map<EPayrollImportColumn, number>();
  const repeated = new Set<EPayrollImportColumn>();
  header.forEach((cell, index) => {
    const column = COLUMN_BY_HEADER.get(normalizeHeader(readText(cell)));
    if (column === undefined) return;
    if (places.has(column)) {
      repeated.add(column);
    } else {
      places.set(column, index);
    }
  });
  return { places, repeated };
};

/**
 * What the reader is asked to hand over: the most a file may have, and room for the rows that turn
 * out to be empty ones, such as a row number filled down past the last employee.
 */
export const PAYROLL_ROWS_READ = 5 * PAYROLL_IMPORT_MAX_ROWS;

/**
 * The rows of a payroll file, or why it is not the template (UC 4.16, 2a). A row that says nothing
 * under the columns of the template is no row, whatever the user keeps beside them.
 */
export const readPayrollSheet = (
  sheets: readonly Pick<IWorkbookSheet, 'filledRowCount' | 'rows'>[],
): TPayrollSheetReading => {
  const [sheet] = sheets;
  if (sheet === undefined || sheets.length !== 1) {
    return refuse({ code: EPayrollFileIssueCode.NotOneSheet });
  }
  if (sheet.rows === null) {
    return refuse({
      code: EPayrollFileIssueCode.TooManyRows,
      params: { rowCount: sheet.filledRowCount - 1 },
    });
  }
  const [header = [], ...body] = sheet.rows;
  const { places, repeated } = placeColumns(header);
  const twice = PAYROLL_TEMPLATE_COLUMNS.find(({ column }) => repeated.has(column));
  if (twice !== undefined) {
    return refuse({
      code: EPayrollFileIssueCode.ColumnRepeated,
      params: { column: twice.header },
    });
  }
  const missing = PAYROLL_TEMPLATE_COLUMNS.filter(({ column }) => !places.has(column));
  if (missing.length > 0) {
    return refuse({
      code: EPayrollFileIssueCode.ColumnsMissing,
      params: { columns: missing.map((column) => column.header) },
    });
  }
  const indexes = [...places.values()];
  const rows = body
    .map((cells, index) => ({ cells, lineNo: index + 2 }))
    .filter(({ cells }) =>
      indexes.some((index) => isBrokenCell(cells[index]) || readText(cells[index]) !== ''),
    )
    .map(({ cells, lineNo }): IPayrollSheetRow => ({
      lineNo,
      cellOf: (column) => cells[places.get(column) ?? -1],
    }));
  if (rows.length === 0) {
    return refuse({ code: EPayrollFileIssueCode.NoRows });
  }
  return rows.length > PAYROLL_IMPORT_MAX_ROWS
    ? refuse({ code: EPayrollFileIssueCode.TooManyRows, params: { rowCount: rows.length } })
    : { rows, issue: null };
};
