import { PARTNER_IMPORT_MAX_ROWS } from '@finny/shared';

import { formatVnNumber } from '@mindra-ui';

import { getPartnerImportColumnLabelKey, PARTNER_IMPORT_COLUMNS } from './import-columns';
import {
  formatPartnerImportReason,
  getPartnerImportLimits,
  getPartnerImportName,
} from './import-format';

import type { IPartnerImport, IPartnerImportRow, IPartnerImportRowInput } from '@finny/shared';
import type { TFunction } from 'i18next';
import type { Cell, Row, Sheet } from 'write-excel-file/browser';

/** `t` of `useTranslation('partner')`. */
type TTranslate = TFunction<'partner'>;

export type TWorkbookSheet = Sheet<Blob>;

/** A row of an import that was not written, with the reason shown on the page. */
export interface IPartnerImportErrorFileRow extends IPartnerImportRowInput {
  reason: string;
}

/** Excel's "Text" number format: `0101234567` typed in such a cell keeps its leading zero. */
const TEXT_FORMAT = '@';

const GUIDE_COLUMN_WIDTH = 28;
const GUIDE_TEXT_WIDTH = 100;
const GUIDE_MAX_WIDTH = 16;
const ROW_NUMBER_WIDTH = 8;
const REASON_WIDTH = 48;

const headerCell = (text: string): Cell => ({ value: text, type: String, fontWeight: 'bold' });

const textCell = (text?: string): Cell => ({ value: text, type: String, format: TEXT_FORMAT });

/** A sentence longer than its column breaks into lines instead of running past it. */
const wrappedCell = (text: string): Cell => ({ value: text, type: String, wrap: true });

const getHeaderRow = (t: TTranslate): Row =>
  PARTNER_IMPORT_COLUMNS.map(({ key, isRequired }) => {
    const label = t(getPartnerImportColumnLabelKey(key));
    return headerCell(isRequired ? `${label} *` : label);
  });

const COLUMN_WIDTHS = PARTNER_IMPORT_COLUMNS.map(({ width }) => ({ width }));

/** Every row a file may hold is formatted as text before anyone types in it. */
const getBlankRows = (): Row[] =>
  Array.from({ length: PARTNER_IMPORT_MAX_ROWS }, () =>
    PARTNER_IMPORT_COLUMNS.map(() => textCell()),
  );

const getGuideSheet = (t: TTranslate): TWorkbookSheet => {
  const limits = getPartnerImportLimits();
  return {
    sheet: t('import.sheet.guide'),
    columns: [
      { width: GUIDE_COLUMN_WIDTH },
      { width: GUIDE_TEXT_WIDTH },
      { width: GUIDE_MAX_WIDTH },
    ],
    data: [
      [headerCell(t('import.guide.title'))],
      [t('import.guide.intro')],
      [t('import.guide.limit', limits)],
      [t('import.guide.existing')],
      [],
      [
        headerCell(t('import.guide.columnHeader')),
        headerCell(t('import.guide.howHeader')),
        headerCell(t('import.guide.maxHeader')),
      ],
      ...PARTNER_IMPORT_COLUMNS.map((column) => [
        t(getPartnerImportColumnLabelKey(column.key)),
        wrappedCell(t(`import.guide.column.${column.key}`, limits)),
        'maxLength' in column ? formatVnNumber(column.maxLength, 0) : '',
      ]),
    ],
  };
};

/** The template: a sheet to fill in under the header row, and a sheet that explains each column. */
export const buildPartnerImportTemplate = (t: TTranslate): TWorkbookSheet[] => [
  {
    sheet: t('import.sheet.data'),
    stickyRowsCount: 1,
    columns: COLUMN_WIDTHS,
    data: [getHeaderRow(t), ...getBlankRows()],
  },
  getGuideSheet(t),
];

/**
 * The rows that were not written, to correct and upload again (UC 4.6 step 7): the columns of the
 * template after the row number and the reason, which the reader skips as columns it does not know.
 */
export const buildPartnerImportErrorFile = (
  rows: IPartnerImportErrorFileRow[],
  t: TTranslate,
): TWorkbookSheet[] => [
  {
    sheet: t('import.sheet.data'),
    stickyRowsCount: 1,
    columns: [{ width: ROW_NUMBER_WIDTH }, { width: REASON_WIDTH }, ...COLUMN_WIDTHS],
    data: [
      [
        headerCell(t('import.rows.column.row')),
        headerCell(t('import.rows.column.reason')),
        ...getHeaderRow(t),
      ],
      ...rows.map(({ rowNumber, reason, cells }) => [
        rowNumber,
        reason,
        ...PARTNER_IMPORT_COLUMNS.map(({ key }) => textCell(cells[key])),
      ]),
    ],
  },
];

/** The rows of an import for its error file, each with the reason the page gives. */
export const toPartnerImportErrorFileRows = (
  rows: IPartnerImportRow[],
  t: TTranslate,
): IPartnerImportErrorFileRow[] =>
  rows.map((row) => ({
    rowNumber: row.rowNumber,
    cells: row.cells,
    reason: formatPartnerImportReason(row, t),
  }));

const XLSX_EXTENSION = /\.xlsx$/i;

/** "Dong-loi-DanhBaDoiTac.xlsx": the error file is named after the file it came from. */
export const getPartnerImportErrorFileName = (
  run: Pick<IPartnerImport, 'source' | 'fileName' | 'externalSystem'>,
  t: TTranslate,
): string =>
  `${t('import.errorFilePrefix')}-${getPartnerImportName(run).replace(XLSX_EXTENSION, '')}.xlsx`;

/** Hands the workbook to the browser as a download. */
export const savePartnerImportWorkbook = async (
  sheets: TWorkbookSheet[],
  fileName: string,
): Promise<void> => {
  // Loaded with the import page only: the list of partners does not pay for it.
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  await writeXlsxFile(sheets).toFile(fileName);
};
