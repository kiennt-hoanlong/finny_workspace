import type {
  EBooksVersion,
  IGeneralJournalLine,
  IGeneralJournalMeta,
  IMisaExport,
  IMisaExportInput,
} from '@finny/shared';

/** A page of the general journal once the envelope is unwrapped: its `meta` says more than a list's. */
export interface IGeneralJournalPage {
  items: IGeneralJournalLine[];
  meta: IGeneralJournalMeta;
}

export interface IJournalEntryPrintVariables {
  id: string;
  /** The version whose content goes on paper. */
  version: EBooksVersion;
}

export interface ICreateMisaExportVariables {
  /** The same one each time the same export is asked for, so that one sent twice is made once. */
  idempotencyKey: string;
  input: IMisaExportInput;
}

/** What it takes to save the file of an export: which one, and under which name. */
export type TMisaExportFileRef = Pick<IMisaExport, 'id' | 'fileName'>;
