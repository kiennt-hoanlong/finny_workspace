import type {
  EJournalEntryCopyKind,
  ICreateJournalEntryInput,
  IUpdateJournalEntryInput,
} from '@finny/shared';

/** What every action on an entry takes: the entry, and the version of it on screen. */
export interface IJournalEntryRef {
  id: string;
  version: number;
}

export interface ICreateJournalEntryVariables {
  /** The same one each time the same form is sent, so that a save sent twice makes one entry. */
  idempotencyKey: string;
  input: ICreateJournalEntryInput;
}

export interface IUpdateJournalEntryVariables {
  id: string;
  input: IUpdateJournalEntryInput;
}

export interface IJournalEntryCopyQuery {
  id: string;
  copyKind: EJournalEntryCopyKind;
}

/** One file of one entry. */
export interface IJournalAttachmentRef {
  entryId: string;
  attachmentId: string;
}
