import type { Sheet } from 'write-excel-file/browser';

/** A sheet of an `.xlsx` file the browser writes: the export of the list, the import's files. */
export type TWorkbookSheet = Sheet<Blob>;

/**
 * Hands the workbook to the browser as a download named `fileName`. Rejects when the file
 * cannot be written: the caller says so.
 */
export const saveWorkbook = async (sheets: TWorkbookSheet[], fileName: string): Promise<void> => {
  // Loaded on the first file only: opening the list of partners does not pay for the writer.
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  await writeXlsxFile(sheets).toFile(fileName);
};
