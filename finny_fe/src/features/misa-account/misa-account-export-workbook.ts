import { formatVnDateTime, headerCell, textCell, typedTextCell } from '@/lib';

import { MISA_ACCOUNT_COLUMNS } from './config';

import type { IMisaAccount, IMisaAccountExport } from '@finny/shared';
import type { TFunction } from 'i18next';
import type { Cell, Row } from 'write-excel-file/browser';

import type { TWorkbookSheet } from '@/lib';

import type { TMisaAccountColumn } from './config';

type TTranslate = TFunction<'misaAccount'>;

interface IExportColumn {
  width: number;
  toCell: (row: IMisaAccount, t: TTranslate) => Cell;
}

/** Bước 5: the six columns of the list. */
const COLUMNS: Record<TMisaAccountColumn, IExportColumn> = {
  code: { width: 18, toCell: ({ code }) => textCell(code) },
  name: { width: 44, toCell: ({ name }) => typedTextCell(name) },
  finnyCode: {
    width: 24,
    toCell: ({ finnyAccount }, t) => textCell(finnyAccount?.code ?? t('label.missing')),
  },
  finnyName: { width: 44, toCell: ({ finnyAccount }) => typedTextCell(finnyAccount?.name) },
  editedBy: { width: 24, toCell: ({ editedBy }) => typedTextCell(editedBy?.name) },
  editedAt: {
    width: 18,
    toCell: ({ editedAt }) => textCell(editedAt && formatVnDateTime(new Date(editedAt))),
  },
};

/** The company, the time and who exported on top, a blank row, then the rows in the order given. */
export const buildMisaAccountExportSheets = (
  { companyName, exportedAt, exportedBy, rows }: IMisaAccountExport,
  t: TTranslate,
): TWorkbookSheet[] => [
  {
    sheet: t('export.sheet'),
    columns: MISA_ACCOUNT_COLUMNS.map((column) => ({ width: COLUMNS[column].width })),
    data: [
      [headerCell(t('export.company')), typedTextCell(companyName)],
      [headerCell(t('export.exportedAt')), textCell(formatVnDateTime(new Date(exportedAt)))],
      [headerCell(t('export.exportedBy')), typedTextCell(exportedBy)],
      [],
      MISA_ACCOUNT_COLUMNS.map((column) => headerCell(t(`column.${column}`))),
      ...rows.map((row): Row =>
        MISA_ACCOUNT_COLUMNS.map((column) => COLUMNS[column].toCell(row, t)),
      ),
    ],
  },
];

export const getMisaAccountExportFileName = (day: string, t: TTranslate): string =>
  t('export.fileName', { day });
