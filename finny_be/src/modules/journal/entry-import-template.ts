import {
  EEntryImportColumn,
  ENTRY_IMPORT_MAX_ROWS,
  ENTRY_IMPORT_TEMPLATE_COLUMNS,
} from '@finny/shared';
import writeXlsxFile, { Cell, Row } from 'write-excel-file/node';
import { headerCell, textCell } from './workbook-cells';

export const ENTRY_IMPORT_TEMPLATE_FILE_NAME = 'mau-but-toan-nhap-bu.xlsx';
const SHEET_NAME = 'Bút toán nhập bù';
const COLUMN_WIDTH = 20;

/**
 * What Excel would change as it is typed: it drops the zeros a code starts with, and one set to
 * American days takes 05/07/2025 for the 7th of May.
 */
const TEXT_COLUMNS: readonly EEntryImportColumn[] = [
  EEntryImportColumn.DocumentDate,
  EEntryImportColumn.DocumentNumber,
  EEntryImportColumn.MisaDebitAccount,
  EEntryImportColumn.MisaCreditAccount,
  EEntryImportColumn.DebitAccount,
  EEntryImportColumn.CreditAccount,
  EEntryImportColumn.DebitParty,
  EEntryImportColumn.CreditParty,
  EEntryImportColumn.DebitFundSource,
  EEntryImportColumn.CreditFundSource,
  EEntryImportColumn.Department,
  EEntryImportColumn.DueDate,
  EEntryImportColumn.PostingDate,
];

/** Every row a file may have, those columns set as text before anyone types in them. */
const composeBlankRows = (): Row[] => {
  const cells = ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ column }): Cell =>
    TEXT_COLUMNS.includes(column) ? textCell('') : null,
  );
  return Array.from({ length: ENTRY_IMPORT_MAX_ROWS }, () => cells);
};

/** The template: one sheet with the headers and nothing under them, so nothing of it is imported. */
export const composeEntryImportTemplate = (): Promise<Buffer> => {
  const headers = ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ header, isRequired = false }): Cell =>
    headerCell(isRequired ? `${header}*` : header),
  );
  return writeXlsxFile([
    {
      sheet: SHEET_NAME,
      columns: headers.map(() => ({ width: COLUMN_WIDTH })),
      data: [headers, ...composeBlankRows()],
    },
  ]).toBuffer();
};
