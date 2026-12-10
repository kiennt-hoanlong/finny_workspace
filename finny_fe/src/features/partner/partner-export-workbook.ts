import { PARTNER_IMPORT_FLAG_WORDS } from '@finny/shared';

import type { IPartnerExportRow } from '@finny/shared';
import type { TFunction } from 'i18next';
import type { Cell, Row } from 'write-excel-file/browser';

import type { TWorkbookSheet } from './workbook';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

/** A column of the export: its header is `export.column.<key>`. */
interface IPartnerExportColumn {
  key: keyof IPartnerExportRow;
  /** In characters. */
  width: number;
  toCell: (row: IPartnerExportRow, t: TTranslate) => Cell;
}

/** Excel's "Text" number format: `0101234567` keeps its leading zero. */
const TEXT_FORMAT = '@';

/** A "yes" of the role columns: the first word Finny's own import reads as yes. */
const FLAG_MARK = PARTNER_IMPORT_FLAG_WORDS.yes[0];

/** QT-35 d: the groups of a partner as their codes, separated by commas. */
const GROUP_SEPARATOR = ',';

const headerCell = (text: string): Cell => ({ value: text, type: String, fontWeight: 'bold' });

/** Digits kept as text, an empty cell too: the type is what lets the format apply to it. */
const textCell = (text: string | null): Cell => ({
  value: text ?? undefined,
  type: String,
  format: TEXT_FORMAT,
});

const flagCell = (isSet: boolean): Cell => (isSet ? FLAG_MARK : null);

/**
 * QT-36 b: the columns of the MISA template of customers and suppliers, in the order the rule
 * lists them, "tư cách" as one column per role. A draft until the AMIS templates come: the
 * header texts are a file format, so rewording one changes the files written after.
 */
export const PARTNER_EXPORT_COLUMNS: readonly IPartnerExportColumn[] = [
  { key: 'code', width: 16, toCell: (row) => textCell(row.code) },
  { key: 'name', width: 40, toCell: (row) => row.name },
  { key: 'kind', width: 14, toCell: (row, t) => t(`kind.${row.kind}`) },
  { key: 'taxCode', width: 18, toCell: (row) => textCell(row.taxCode) },
  { key: 'address', width: 40, toCell: (row) => row.address },
  { key: 'phone', width: 18, toCell: (row) => textCell(row.phone) },
  { key: 'email', width: 28, toCell: (row) => row.email },
  { key: 'isCustomer', width: 16, toCell: (row) => flagCell(row.isCustomer) },
  { key: 'isSupplier', width: 18, toCell: (row) => flagCell(row.isSupplier) },
  {
    key: 'groups',
    width: 18,
    // No group leaves the cell empty, as an empty address does.
    toCell: (row) => row.groups.map((group) => group.code).join(GROUP_SEPARATOR) || null,
  },
];

/**
 * "Xuất ra Excel" (QT-36): one sheet, the header row frozen, a row per partner in the order the
 * API gives (by code). No partner gives a file with the header only.
 */
export const buildPartnerExportSheets = (
  rows: IPartnerExportRow[],
  t: TTranslate,
): TWorkbookSheet[] => [
  {
    sheet: t('export.sheet'),
    stickyRowsCount: 1,
    columns: PARTNER_EXPORT_COLUMNS.map(({ width }) => ({ width })),
    data: [
      PARTNER_EXPORT_COLUMNS.map(({ key }) => headerCell(t(`export.column.${key}`))),
      ...rows.map((row): Row => PARTNER_EXPORT_COLUMNS.map(({ toCell }) => toCell(row, t))),
    ],
  },
];

/** "DanhBaDoiTac-MISA-2027-02-05.xlsx": `day` is today in Vietnam time, `yyyy-mm-dd`. */
export const getPartnerExportFileName = (day: string, t: TTranslate): string =>
  t('export.fileName', { day });
