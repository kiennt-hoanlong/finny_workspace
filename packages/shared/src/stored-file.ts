/**
 * FIN-13: what a file kept by the file storage is for. A route that attaches a file takes only one
 * kept for its own purpose, by its own caller, at the working company: a payroll file can then
 * never be attached to an entry and read by everyone who may see that entry.
 */
export const EStoredFilePurpose = {
  /** A voucher of a journal entry, or what a reversal is made on the ground of. */
  JournalEvidence: 'JOURNAL_EVIDENCE',
  /** The Excel file of a catch-up payroll import (QT-82). Kept with the import, never attached. */
  PayrollImport: 'PAYROLL_IMPORT',
  /** The file of an export to MISA, made by the system (FIN-02 QT-89). */
  MisaExport: 'MISA_EXPORT',
  /** What shows why a balance discrepancy was marked as resolved (UC 4.13). */
  ReconciliationEvidence: 'RECONCILIATION_EVIDENCE',
  /** FIN-02 Bảng 4.3 rows 9 and 12: the tax notice and the annual statements of a fiscal year. */
  FiscalYearDocument: 'FISCAL_YEAR_DOCUMENT',
  /** FIN-02 Bảng 4.16 row 15: the bank's confirmation that the account is open. */
  CashSourceConfirmation: 'CASH_SOURCE_CONFIRMATION',
  /** FIN-21 4.9 bước 2: the evidence sent with a request to the CEO. */
  ApprovalEvidence: 'APPROVAL_EVIDENCE',
  /** FIN-02 Bảng 4.7a row 7: the signed text of an accounting regulation. */
  AccountingRegulation: 'ACCOUNTING_REGULATION',
  /** The Excel file of a catch-up entry import (UC 4.17). Kept with the import, never attached. */
  EntryImport: 'ENTRY_IMPORT',
} as const;

export type EStoredFilePurpose = (typeof EStoredFilePurpose)[keyof typeof EStoredFilePurpose];

/** FIN-01 mục 6 dòng 4: 20 x 1.048.576 bytes. */
export const UPLOAD_FILE_MAX_BYTES = 20 * 1024 * 1024;

/** The files a document of FIN-02 may be (mục 2.3 dòng 17), by the end of their names. */
const DOCUMENT_EXTENSIONS: readonly string[] = ['pdf', 'jpg', 'jpeg', 'png'];

/** "HOP-DONG.PDF" gives "pdf"; `null` for a name that ends in none. */
export const readFileExtension = (fileName: string): string | null =>
  /\.([^.]+)$/.exec(fileName)?.[1]?.toLowerCase() ?? null;

/** Its name says it is a PDF or a photo; what is in it is for the backend to read. */
export const hasDocumentExtension = (fileName: string): boolean =>
  DOCUMENT_EXTENSIONS.includes(readFileExtension(fileName) ?? '');

/** The workbooks of Excel, by the end of their names. */
const WORKBOOK_EXTENSIONS: readonly string[] = ['xlsx', 'xls'];

/**
 * Its name says it is a workbook of Excel, which the evidence of a balance discrepancy may be
 * besides a document (FIN-13 UC 4.13, "Tệp đính kèm").
 */
export const hasWorkbookExtension = (fileName: string): boolean =>
  WORKBOOK_EXTENSIONS.includes(readFileExtension(fileName) ?? '');

export const UPLOAD_FILE_NAME_MAX_LENGTH = 255;

/**
 * The answer of every upload route (FIN-13 model: `POST <module>/attachments/upload`): a file kept,
 * to attach when its record is saved.
 */
export interface IUploadedStoredFile {
  storedFileId: string;
  fileName: string;
  byteSize: number;
  /** A file of the same content the company already has: warned about, not refused (FIN-21 QT-16). */
  duplicateOf: { storedFileId: string; fileName: string } | null;
}

/** A stored file as a record names it once attached. */
export interface IStoredFileRef {
  id: string;
  fileName: string;
  sizeBytes: number;
}
