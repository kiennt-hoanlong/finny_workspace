import { headerCell, textCell, typedTextCell } from '@/lib';

import type { IExpenseItem } from '@finny/shared';
import type { TFunction } from 'i18next';
import type { Cell, Row } from 'write-excel-file/browser';

import type { TWorkbookSheet } from '@/lib';

import type { IExpenseTreeRow } from './expense-item-view';

type TTranslate = TFunction<'expenseItem'>;

interface IExpenseExportColumn {
  /** The header: a key of the `expenseItem` namespace. */
  header: string;
  width: number;
  toCell: (item: IExpenseItem, t: TTranslate, groupCode: string | null) => Cell;
}

const yesNo = (value: boolean, t: TTranslate): string => (value ? t('yes') : t('no'));

/** 4.8 bước 1: the columns of the tree, then legal basis, deduction condition, required documents. */
const COLUMNS: readonly IExpenseExportColumn[] = [
  { header: 'column.code', width: 16, toCell: (item) => typedTextCell(item.code) },
  { header: 'column.name', width: 40, toCell: (item) => typedTextCell(item.name) },
  { header: 'export.group', width: 12, toCell: (_item, _t, group) => typedTextCell(group) },
  { header: 'export.level', width: 6, toCell: (item) => item.level },
  { header: 'column.nature', width: 20, toCell: (item, t) => t(`nature.${item.nature}`) },
  {
    header: 'field.costElement',
    width: 26,
    toCell: (item, t) => (item.costElement ? t(`costElement.${item.costElement}`) : null),
  },
  {
    header: 'column.account',
    width: 14,
    toCell: (item) => textCell(item.suggestedAccount?.code ?? null),
  },
  { header: 'column.deductible', width: 16, toCell: (item, t) => yesNo(item.isDeductible, t) },
  { header: 'field.legalBasis', width: 40, toCell: (item) => typedTextCell(item.legalBasis) },
  {
    header: 'field.deductionCondition',
    width: 40,
    toCell: (item) => typedTextCell(item.deductionCondition),
  },
  {
    header: 'export.requiredDocuments',
    width: 40,
    toCell: (item) =>
      typedTextCell(
        item.documents
          .filter((document) => document.isRequired)
          .map((document) => document.name)
          .join(', ') || null,
      ),
  },
  { header: 'column.status', width: 16, toCell: (item, t) => t(`status.${item.status}`) },
];

/** "Xuất ra Excel" (4.8 bước 1): the rows the filters show, groups with their items. */
export const buildExpenseItemExportSheets = (
  rows: readonly IExpenseTreeRow[],
  t: TTranslate,
): TWorkbookSheet[] => {
  const codeById = new Map(rows.map(({ item }) => [item.id, item.code]));
  return [
    {
      sheet: t('export.sheet'),
      columns: COLUMNS.map(({ width }) => ({ width })),
      data: [
        COLUMNS.map(({ header }) => headerCell(t(header))),
        ...rows.map(({ item }): Row =>
          COLUMNS.map(({ toCell }) =>
            toCell(item, t, item.parentId ? (codeById.get(item.parentId) ?? null) : null),
          ),
        ),
      ],
    },
  ];
};

export const getExpenseItemExportFileName = (day: string, t: TTranslate): string =>
  t('export.fileName', { day });
