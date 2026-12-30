import { Row, Sheet } from 'write-excel-file/node';
import { BUSINESS_TIME_ZONE } from '../../common/rules/calendar';
import { EMisaChange, IMisaComparedEntry, TMisaChange } from './misa-export-comparison.rules';
import {
  IMisaVoucherColumn,
  MISA_VOUCHER_COLUMNS,
  MISA_VOUCHER_SHEET_NAME,
} from './misa-export-template';
import { IMisaPlannedEntry } from './misa-export.rules';
import { dayCell, headerCell, numberCell, textCell } from './workbook-cells';

export type TMisaSheet = Pick<Sheet<Buffer>, 'sheet' | 'columns' | 'data'>;

/**
 * What Finny adds after the columns of MISA (QT-89 c, j). The file is in Vietnamese, the language of
 * the books, whatever language the screen is in.
 */
const FINNY_COLUMNS = [
  { header: 'Số bút toán Finny', width: 20 },
  { header: 'Xuất lần đầu ở lần số', width: 24 },
];

/** The header is the first row: that is where the import of MISA looks for the names. */
const composeSheet = (
  sheet: string,
  columns: readonly Pick<IMisaVoucherColumn, 'header' | 'width'>[],
  rows: readonly Row[],
): TMisaSheet => ({
  sheet,
  columns: columns.map(({ width }) => ({ width })),
  data: [columns.map(({ header }) => headerCell(header)), ...rows],
});

/** QT-89 f, j: MISA's own columns, then the entry of Finny and the first export that held it. */
const composeVoucherSheet = (entries: readonly IMisaPlannedEntry[]): TMisaSheet =>
  composeSheet(
    MISA_VOUCHER_SHEET_NAME,
    [...MISA_VOUCHER_COLUMNS, ...FINNY_COLUMNS],
    entries.flatMap(({ entry, rows, firstExportNo }) =>
      rows.map((row): Row => [
        ...MISA_VOUCHER_COLUMNS.map(({ toCell }) => toCell(row)),
        textCell(entry.entryNumber),
        firstExportNo === null ? null : numberCell(firstExportNo, '0'),
      ]),
    ),
  );

const COMPARISON_COLUMNS = [
  { header: 'Số bút toán', width: 20 },
  { header: 'Ngày hạch toán', width: 18 },
  { header: 'Thay đổi', width: 28 },
];

const CHANGE_LABELS: Readonly<Record<TMisaChange, string>> = {
  [EMisaChange.Added]: 'Mới',
  [EMisaChange.Amended]: 'Đã sửa (Cần xuất lại)',
  [EMisaChange.Reversed]: 'Đã đảo',
  [EMisaChange.Cancelled]: 'Đã hủy',
};

const composeComparisonSheet = (entries: readonly IMisaComparedEntry[]): TMisaSheet =>
  composeSheet(
    'Thay đổi so với lần xuất trước',
    COMPARISON_COLUMNS,
    entries.map(({ entry, change }): Row => [
      textCell(entry.entryNumber),
      dayCell(entry.postingDate),
      textCell(CHANGE_LABELS[change]),
    ]),
  );

/** QT-89: one sheet, and a second one when the period was exported before (`comparison`). */
export const composeMisaSheets = (
  entries: readonly IMisaPlannedEntry[],
  comparison: readonly IMisaComparedEntry[] | null,
): TMisaSheet[] => [
  composeVoucherSheet(entries),
  ...(comparison === null ? [] : [composeComparisonSheet(comparison)]),
];

const momentFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
});

/**
 * QT-89: the company, the period and the moment, in letters any file system takes:
 * `MDR-01-2027-20270205-1005.xlsx`.
 */
export const composeMisaFileName = (companyCode: string, periodStart: string, at: Date): string => {
  const [year, month] = periodStart.split('-');
  // "2027-02-05, 10:05" becomes "20270205-1005".
  const moment = momentFormat.format(at).replace(/[-:]/g, '').replace(', ', '-');
  const code = companyCode.replace(/[^A-Za-z0-9]+/g, '_');
  return `${code}-${month}-${year}-${moment}.xlsx`;
};
