import {
  PARTNER_IMPORT_CELL_MAX_LENGTH,
  PARTNER_IMPORT_MAX_BODY_BYTES,
  PARTNER_IMPORT_MAX_FILE_BYTES,
  PARTNER_IMPORT_MAX_ROWS,
} from '@finny/shared';

import { rejectAsNetworkError } from '@/lib';
import { normalizeSearchText } from '@mindra-ui';

import { formatPartnerImportCellAddress } from './import-cell-address';
import {
  PARTNER_IMPORT_COLUMNS,
  PARTNER_IMPORT_DIGIT_COLUMNS,
  PARTNER_IMPORT_FILE_COLUMNS,
  PARTNER_IMPORT_FILE_EXTENSION,
  PARTNER_IMPORT_HEADER_SCAN_ROWS,
} from './import-columns';
import { findPartnerImportFormulaProblem } from './import-file-formulas';

import type {
  EPartnerImportColumn,
  ICreatePartnerImportInput,
  IPartnerImportRowInput,
  TPartnerImportCells,
} from '@finny/shared';
import type { Row, SheetData } from 'read-excel-file/universal';

import type { TPartnerImportFormulaProblem } from './import-file-formulas';

/** Header texts a column is known by: its label in every language of the app. */
export type TPartnerImportHeaders = (key: EPartnerImportColumn) => readonly string[];

/**
 * Why a file is not sent to the API (UC 4.6, exceptions 2a to 2c). `unreadable` is a file named
 * `.xlsx` that is not a workbook, as another kind renamed, or that cannot be opened (MSG-CHUNG-27);
 * `invalidTemplate`, a workbook without a column every file must have; `noRows`, a template
 * nobody filled in; `readFailed`, a reader that failed in a way of its own; `fileChanged`, a file
 * the browser no longer reads, as once it is saved again after it was chosen; `bodyTooLarge`,
 * rows within the limits whose text is still more than the server takes at once. The ones below
 * name what the file holds, or the cell to correct: Excel shows in it something else than what
 * sending the file would write.
 */
export type TPartnerImportFileProblem =
  'unreadable' | 'invalidTemplate' | 'bodyTooLarge' | 'noRows' | 'readFailed' | 'fileChanged';

export type TPartnerImportFileFailure =
  | { file: null; problem: TPartnerImportFileProblem }
  /** A file not named `.xlsx`, `.csv` and `.xls` included (MSG-CHUNG-28). */
  | { file: null; problem: 'wrongType'; fileName: string }
  /** More rows than an import takes: how many the file holds (2b). */
  | { file: null; problem: 'tooManyRows'; rows: number }
  /** A file over the size limit (2b). */
  | { file: null; problem: 'tooHeavy'; bytes: number }
  /** A number or a date in a column of digits, in the cell Excel names `C5`. */
  | { file: null; problem: 'numberCell'; column: EPartnerImportColumn; cell: string }
  | ({ file: null } & TPartnerImportFormulaProblem);

/** A file read: what `POST /partner-imports` takes, or why it was not sent. */
export type TPartnerImportFileResult =
  { file: ICreatePartnerImportInput; problem: null } | TPartnerImportFileFailure;

/** A cell Excel holds as a number, as the file stores it: `101234567` for `0101234567`. */
class NumberCellValue {
  constructor(public readonly text: string) {}
}

type TCellValue = Row<NumberCellValue>[number] | undefined;

type TSheet = SheetData<NumberCellValue>;

type TColumnPositions = Map<number, EPartnerImportColumn>;

interface IHeader {
  /** Index of the header row in the sheet: the reader starts at A1, so Excel's row is one more. */
  index: number;
  positions: TColumnPositions;
}

const ISO_DATE_LENGTH = 10;

const reject = (problem: TPartnerImportFileProblem): TPartnerImportFileFailure => ({
  file: null,
  problem,
});

/** Bytes of `value` as the body of a request: JSON in UTF-8. */
const measureJson = (value: ICreatePartnerImportInput): number =>
  new TextEncoder().encode(JSON.stringify(value)).length;

/** A number cell is told apart from a text cell, whose digits are as typed. */
const markNumber = (text: string): NumberCellValue => new NumberCellValue(text);

const isInvalidDate = (value: TCellValue): boolean =>
  value instanceof Date && Number.isNaN(value.getTime());

const toCellText = (value: TCellValue): string => {
  if (value === null || value === undefined || isInvalidDate(value)) return '';
  if (value instanceof NumberCellValue) return value.text;
  if (value instanceof Date) return value.toISOString().slice(0, ISO_DATE_LENGTH);
  // Only a file Excel did not write holds more: the row is then judged too long, not refused.
  return String(value).trim().slice(0, PARTNER_IMPORT_CELL_MAX_LENGTH);
};

/**
 * A cell Excel changed: a number or a date in a column of digits (`0101234567` kept as
 * 101234567, `1-2` made a date), or a number shown as a date too large to be one (`#####`).
 */
const isChangedCell = (key: EPartnerImportColumn, value: TCellValue): boolean =>
  isInvalidDate(value) ||
  (PARTNER_IMPORT_DIGIT_COLUMNS.has(key) &&
    (value instanceof NumberCellValue || value instanceof Date));

/** `Tên đối tác *` and `ten doi tac` are the same header. */
const normalizeHeader = (text: string): string => normalizeSearchText(text.replaceAll('*', ''));

const indexHeaders = (headers: TPartnerImportHeaders): Map<string, EPartnerImportColumn> =>
  new Map(
    PARTNER_IMPORT_COLUMNS.flatMap(({ key }) =>
      headers(key).map((text) => [normalizeHeader(text), key] as const),
    ),
  );

/** Where each column sits when `row` is the header row of the template, otherwise `null`. */
const matchHeaderRow = (
  row: Row<NumberCellValue>,
  keyByHeader: Map<string, EPartnerImportColumn>,
): TColumnPositions | null => {
  const positions: TColumnPositions = new Map();
  const found = new Set<EPartnerImportColumn>();
  row.forEach((cell, position) => {
    const key = keyByHeader.get(normalizeHeader(toCellText(cell)));
    // A header written twice: the first column wins.
    if (!key || found.has(key)) return;
    found.add(key);
    positions.set(position, key);
  });
  return PARTNER_IMPORT_FILE_COLUMNS.every((key) => found.has(key)) ? positions : null;
};

/** The header row among the first rows of the sheet, and where each column sits in it. */
const findHeader = (
  sheet: TSheet,
  keyByHeader: Map<string, EPartnerImportColumn>,
): IHeader | null =>
  sheet
    .slice(0, PARTNER_IMPORT_HEADER_SCAN_ROWS)
    .flatMap((row, index): IHeader[] => {
      const positions = matchHeaderRow(row, keyByHeader);
      return positions ? [{ index, positions }] : [];
    })
    .at(0) ?? null;

/** The first cell of the template's columns, under the header, that Excel changed. */
const findChangedCell = (sheet: TSheet, header: IHeader): TPartnerImportFileFailure | null =>
  sheet
    .flatMap((row, index) =>
      index <= header.index
        ? []
        : [...header.positions]
            .filter(([position, key]) => isChangedCell(key, row[position]))
            .map(([position, column]): TPartnerImportFileFailure => ({
              file: null,
              problem: 'numberCell',
              column,
              cell: formatPartnerImportCellAddress({ column: position, row: index + 1 }),
            })),
    )
    .at(0) ?? null;

const toCells = (row: Row<NumberCellValue>, positions: TColumnPositions): TPartnerImportCells =>
  Object.fromEntries(
    [...positions].flatMap(([position, key]) => {
      const text = toCellText(row[position]);
      return text ? [[key, text] as const] : [];
    }),
  );

/** The rows under the header that hold something; an empty row keeps its number. */
const toRows = (rows: TSheet, positions: TColumnPositions): IPartnerImportRowInput[] =>
  rows.flatMap((row, index) => {
    const cells = toCells(row, positions);
    return Object.keys(cells).length > 0 ? [{ rowNumber: index + 1, cells }] : [];
  });

/** Fetched with the first file: opening the list of partners does not pay for it. */
const loadReader = async () => {
  const { readSheet } = await import('read-excel-file/universal');
  return readSheet;
};

/**
 * The first sheet of the file, or `null` when it is no workbook: another kind of file renamed, a
 * damaged one, or one that asks for a password.
 */
const readFirstSheet = async (bytes: ArrayBuffer): Promise<TSheet | null> => {
  const readSheet = await loadReader().catch(rejectAsNetworkError);
  try {
    return await readSheet(bytes, { parseNumber: markNumber });
  } catch {
    return null;
  }
};

/**
 * Reads a file chosen for import. Only the shape of the file is judged here (it is the
 * template, within the limits, holding what the user sees); the API judges each row and keeps
 * the result. Rejects with a `NetworkError` when the reader itself could not be fetched.
 */
export const readPartnerImportFile = async (
  file: File,
  headers: TPartnerImportHeaders,
): Promise<TPartnerImportFileResult> => {
  if (!PARTNER_IMPORT_FILE_EXTENSION.test(file.name))
    return { file: null, problem: 'wrongType', fileName: file.name };
  if (file.size > PARTNER_IMPORT_MAX_FILE_BYTES)
    return { file: null, problem: 'tooHeavy', bytes: file.size };
  // Read once, for the reader and for the look at its formulas. A browser does not read a file
  // saved again after it was chosen, as once a cell this names was corrected in Excel.
  const bytes = await file.arrayBuffer().catch(() => null);
  if (!bytes) return reject('fileChanged');
  const sheet = await readFirstSheet(bytes);
  if (!sheet) return reject('unreadable');

  const header = findHeader(sheet, indexHeaders(headers));
  if (!header) return reject('invalidTemplate');

  const data = sheet.slice(header.index + 1);
  const rows = toRows(data, header.positions);
  if (rows.length > PARTNER_IMPORT_MAX_ROWS)
    return { file: null, problem: 'tooManyRows', rows: rows.length };

  const changed = findChangedCell(sheet, header);
  if (changed) return changed;
  // The reader gives such a cell as empty: the row would go without its code or its name, and a
  // sheet of formulas alone would look like a template nobody filled in.
  const formulaProblem = await findPartnerImportFormulaProblem(
    bytes,
    ({ column, row }) => header.positions.has(column) && row > header.index + 1,
  );
  if (formulaProblem) return { file: null, ...formulaProblem };
  if (rows.length === 0) return reject('noRows');
  const input = { fileName: file.name, rows };
  // The rows go as JSON, larger than the file: long texts can take them past what the server
  // takes, which would refuse them only once all of it was sent.
  if (measureJson(input) > PARTNER_IMPORT_MAX_BODY_BYTES) return reject('bodyTooLarge');
  return { file: input, problem: null };
};
