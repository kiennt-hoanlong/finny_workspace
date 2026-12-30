import type {
  ICancelEntryImportInput,
  ICreateEntryImportInput,
  IDeleteEntryImportInput,
  IEntryImportPosting,
  IPostEntryImportInput,
} from '@finny/shared';
import type { ReactNode } from 'react';

/** What a page of the feature shows until its read is there, or in its place once it failed. */
export interface IReadSlots {
  loading: ReactNode;
  /** The backend refuses what the page shows. */
  forbidden: ReactNode;
  renderError: (failure: {
    error: Error;
    onRetry: () => void;
    requestId: string | undefined;
  }) => ReactNode;
}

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

/** "Lập bút toán Nháp" of a check, with its choices. */
export interface ICreateEntryImportVariables extends ICreateEntryImportInput {
  /** It was sent before and never answered: what became of it is read, and it is not sent again. */
  isSent?: boolean;
}

/** "Ghi sổ lần nhập" of an import, as its dialog showed it. */
export interface IPostEntryImportVariables extends IPostEntryImportInput {
  id: string;
}

/** "Xóa lần nhập" of an import, as its dialog showed it. */
export interface IDeleteEntryImportVariables extends IDeleteEntryImportInput {
  id: string;
}

/** The same of "Hủy lần nhập". */
export interface ICancelEntryImportVariables extends ICancelEntryImportInput {
  id: string;
}

/** What "Ghi sổ lần nhập" did when drafts are left (UC 4.17, 5a), for the page to tell. */
export interface IEntryPostOutcome {
  /** `null`: no draft could be posted. */
  posting: IEntryImportPosting | null;
}
