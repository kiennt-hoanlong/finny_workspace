import type { Cell, Sheet } from 'write-excel-file/browser';

/** A sheet of an `.xlsx` file the browser writes: an export of a list, the import files of FIN-03. */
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

/** What Excel would read as a formula. */
const FORMULA_START = /^[=+\-@]/;

/**
 * A text someone typed: one that looks like a formula gets an apostrophe before it, so Excel never
 * runs it (FIN-02 QT-89 p).
 */
export const guardFormula = (text: string): string =>
  FORMULA_START.test(text) ? `'${text}` : text;

/** A text someone typed, such as a name, as `guardFormula` leaves it. */
export const typedTextCell = (text?: string | null): Cell => textCell(text && guardFormula(text));

/**
 * Hands the workbook to the browser as a download named `fileName`. Rejects when the file
 * cannot be written: the caller says so.
 */
export const saveWorkbook = async (sheets: TWorkbookSheet[], fileName: string): Promise<void> => {
  // Loaded with the first file only: opening a page does not pay for the writer.
  const { default: writeXlsxFile } = await import('write-excel-file/browser');
  await writeXlsxFile(sheets).toFile(fileName);
};
