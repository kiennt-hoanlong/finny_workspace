import type { Cell, Sheet } from 'write-excel-file/browser';

/** A sheet of an `.xlsx` file the browser writes: the export of the list, the import's files. */
export type TWorkbookSheet = Sheet<Blob>;

/** Why the last file was not saved: the API did not give its rows, or the file was not written. */
export type TWorkbookFailure = { step: 'read'; error: unknown } | { step: 'write' };

/** Excel's "Text" number format: `0101234567` keeps its leading zero, written or typed. */
const TEXT_FORMAT = '@';

export const headerCell = (text: string): Cell => ({
  value: text,
  type: String,
  fontWeight: 'bold',
});

/**
 * Digits kept as text: a code, a tax code, a phone. An empty cell too, as the blank rows of the
 * import template are: the type is what lets the format apply to it.
 */
export const textCell = (text?: string | null): Cell => ({
  value: text ?? undefined,
  type: String,
  format: TEXT_FORMAT,
});

/**
 * Hands the workbook to the browser as a download named `fileName`. Rejects when the file
 * cannot be written: the caller says so.
 */
export const saveWorkbook = async (sheets: TWorkbookSheet[], fileName: string): Promise<void> => {
  // Loaded with the first file only: opening a page of partners does not pay for the writer.
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  await writeXlsxFile(sheets).toFile(fileName);
};
