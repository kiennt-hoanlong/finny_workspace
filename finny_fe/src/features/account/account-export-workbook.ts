import { formatVnDateTime, headerCell, textCell, typedTextCell } from '@/lib';

import { getTrackingLabels } from './account-view';

import type { IAccountExport, IAccountView } from '@finny/shared';
import type { TFunction } from 'i18next';
import type { Cell, Row } from 'write-excel-file/browser';

import type { TWorkbookSheet } from '@/lib';

/** `t` of `useTranslation('account')`. */
type TTranslate = TFunction<'account'>;

interface IAccountExportColumn {
  /** The header: a key of the `account` namespace. */
  header: string;
  width: number;
  toCell: (row: IAccountView, t: TTranslate) => Cell;
}

const yesNo = (value: boolean, t: TTranslate): string => (value ? t('filter.yes') : t('filter.no'));

/** UC 4.1 bước 6: the columns of the tree, in its order, and "Riêng" last. */
export const ACCOUNT_EXPORT_COLUMNS: readonly IAccountExportColumn[] = [
  { header: 'column.code', width: 14, toCell: (row) => textCell(row.code) },
  { header: 'column.name', width: 44, toCell: (row) => typedTextCell(row.name) },
  { header: 'column.level', width: 6, toCell: (row) => row.level },
  { header: 'column.type', width: 22, toCell: (row, t) => t(`type.${row.type}`) },
  {
    header: 'column.balanceNature',
    width: 16,
    toCell: (row, t) => (row.balanceNature ? t(`balance.${row.balanceNature}`) : null),
  },
  { header: 'column.isPostable', width: 14, toCell: (row, t) => yesNo(row.isPostable, t) },
  {
    header: 'column.tracking',
    width: 36,
    toCell: (row, t) => getTrackingLabels(row, t).join(', ') || null,
  },
  {
    header: 'column.manualControlLevel',
    width: 20,
    toCell: (row, t) => t(`control.${row.manualControlLevel}`),
  },
  { header: 'column.status', width: 14, toCell: (row, t) => t(`status.${row.status}`) },
  { header: 'badge.own', width: 8, toCell: (row, t) => yesNo(row.isOwn, t) },
];

/**
 * "Xuất ra Excel" of the chart: the company, the time and who exported on top (UC 4.1 bước 6),
 * a blank row, then the rows the filters show.
 */
export const buildAccountExportSheets = (
  { companyName, exportedAt, exportedBy, rows }: IAccountExport,
  t: TTranslate,
): TWorkbookSheet[] => [
  {
    sheet: t('export.sheet'),
    columns: ACCOUNT_EXPORT_COLUMNS.map(({ width }) => ({ width })),
    data: [
      [headerCell(t('export.company')), typedTextCell(companyName)],
      [headerCell(t('export.exportedAt')), formatVnDateTime(new Date(exportedAt))],
      [headerCell(t('export.exportedBy')), typedTextCell(exportedBy)],
      [],
      ACCOUNT_EXPORT_COLUMNS.map(({ header }) => headerCell(t(header))),
      ...rows.map((row): Row => ACCOUNT_EXPORT_COLUMNS.map(({ toCell }) => toCell(row, t))),
    ],
  },
];

export const getAccountExportFileName = (day: string, t: TTranslate): string =>
  t('export.fileName', { day });
