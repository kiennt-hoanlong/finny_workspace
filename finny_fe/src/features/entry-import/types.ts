import type { ICreateEntryImportInput } from '@finny/shared';

/** A sentence on a row of the file. Each says its row, so no two of a list are the same. */
export interface IRowSentence {
  rowNo: number;
  text: string;
}

/** A line of "Chứng từ bị bỏ qua": one thing wrong with one row of a document. */
export interface ISkippedSentence extends IRowSentence {
  /** What the column of the document number says, with or without one. */
  documentNumber: string;
}

/** Whose error file "Tải tệp lỗi" makes: that of a check, as its choices are, or of an import. */
export type TErrorFileSource = ICreateEntryImportInput | { importId: string };
