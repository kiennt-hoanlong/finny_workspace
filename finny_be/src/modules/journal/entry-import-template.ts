import { ENTRY_IMPORT_TEMPLATE_COLUMNS } from '@finny/shared';
import writeXlsxFile, { Cell } from 'write-excel-file/node';
import { headerCell } from './workbook-cells';

export const ENTRY_IMPORT_TEMPLATE_FILE_NAME = 'mau-but-toan-nhap-bu.xlsx';
const SHEET_NAME = 'Bút toán nhập bù';
const COLUMN_WIDTH = 20;

/** The template: one sheet that holds the headers and no row, so that nothing of it is imported. */
export const composeEntryImportTemplate = (): Promise<Buffer> => {
  const headers = ENTRY_IMPORT_TEMPLATE_COLUMNS.map(({ header, isRequired = false }): Cell =>
    headerCell(isRequired ? `${header}*` : header),
  );
  return writeXlsxFile([
    {
      sheet: SHEET_NAME,
      columns: headers.map(() => ({ width: COLUMN_WIDTH })),
      data: [headers],
    },
  ]).toBuffer();
};
