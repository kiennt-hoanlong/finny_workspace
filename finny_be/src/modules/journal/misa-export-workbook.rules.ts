import { Cell, Row, Sheet } from 'write-excel-file/node';
import { BUSINESS_TIME_ZONE } from '../../common/rules/calendar';
import { EMisaChange, IMisaComparedEntry, TMisaChange } from './misa-export-comparison.rules';
import {
  IMisaVoucherColumn,
  MISA_VOUCHER_COLUMNS,
  MISA_VOUCHER_SHEET_NAME,
} from './misa-export-template';
import { IMisaExportPlan, IMisaMainEntry, TMisaManualEntry } from './misa-export.rules';
import {
  dayCell,
  DONG_FORMAT,
  headerCell,
  numberCell,
  textCell,
  typedTextCell,
} from './workbook-cells';

export type TMisaSheet = Pick<Sheet<Buffer>, 'sheet' | 'columns' | 'data'>;

/** The file is in Vietnamese, the language of the books, whatever language the screen is in. */
const FIRST_EXPORT = { header: 'Xuất lần đầu ở lần số', width: 24 };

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

/** QT-89 f, j: MISA's own columns, then the first export that held the entry. */
const composeVoucherSheet = (entries: readonly IMisaMainEntry[]): TMisaSheet =>
  composeSheet(
    MISA_VOUCHER_SHEET_NAME,
    [...MISA_VOUCHER_COLUMNS, FIRST_EXPORT],
    entries.flatMap(({ rows, firstExportNo }) =>
      rows.map((row): Row => [
        ...MISA_VOUCHER_COLUMNS.map(({ toCell }) => toCell(row)),
        firstExportNo === null ? null : numberCell(firstExportNo, '0'),
      ]),
    ),
  );

const MANUAL_COLUMNS = [
  { header: 'Số bút toán', width: 20 },
  { header: 'Ngày hạch toán', width: 18 },
  { header: 'Diễn giải', width: 44 },
  { header: 'Tài khoản Finny', width: 18 },
  { header: 'Bên', width: 8 },
  { header: 'Số tiền', width: 20 },
];

const amountCells = (debit: number, credit: number): Cell[] =>
  debit > 0
    ? [textCell('Nợ'), numberCell(debit, DONG_FORMAT)]
    : [textCell('Có'), numberCell(credit, DONG_FORMAT)];

/** QT-89 e: the entries MISA cannot take, line by line, with the accounts of Finny. */
const composeManualSheet = (entries: readonly TMisaManualEntry[]): TMisaSheet =>
  composeSheet(
    'Nhập tay vào MISA',
    MANUAL_COLUMNS,
    entries.flatMap(({ entryNumber, postingDate, description, lines }) =>
      lines.map((line): Row => [
        textCell(entryNumber),
        dayCell(postingDate),
        typedTextCell(line.description ?? description),
        textCell(line.accountCode),
        ...amountCells(line.debit, line.credit),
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

/** QT-89 f: two sheets, and a third one when the period was exported before (`comparison`). */
export const composeMisaSheets = (
  { main, manual }: Pick<IMisaExportPlan, 'main' | 'manual'>,
  comparison: readonly IMisaComparedEntry[] | null,
): TMisaSheet[] => [
  composeVoucherSheet(main),
  composeManualSheet(manual),
  ...(comparison === null ? [] : [composeComparisonSheet(comparison)]),
];

const momentFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: BUSINESS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hourCycle: 'h23',
});

/**
 * QT-89 f: the company, the period and the moment, in letters any file system takes:
 * `HL-so-nhat-ky-chung-01-2027-20270128-153000.xlsx`.
 */
export const composeMisaFileName = (companyCode: string, periodStart: string, at: Date): string => {
  const [year, month] = periodStart.split('-');
  // "2027-01-28, 15:30:00" becomes "20270128-153000".
  const moment = momentFormat.format(at).replace(/[-:]/g, '').replace(', ', '-');
  const code = companyCode.replace(/[^A-Za-z0-9]+/g, '_');
  return `${code}-so-nhat-ky-chung-${month}-${year}-${moment}.xlsx`;
};
