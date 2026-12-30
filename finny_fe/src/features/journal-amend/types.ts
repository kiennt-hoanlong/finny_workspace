import type {
  IAmendJournalEntryInput,
  IAttachJournalFilesInput,
  ICancelJournalEntryInput,
  IDetachJournalFileInput,
  IReverseJournalEntryInput,
  IUpdateJournalAttachmentInput,
} from '@finny/shared';

import type { IJournalAttachmentRef } from '@/features/journal';

/** "Sửa" of a posted entry: the entry, and what the form sends. */
export interface IAmendJournalEntryVariables {
  id: string;
  input: IAmendJournalEntryInput;
}

export interface ICancelJournalEntryVariables {
  id: string;
  input: ICancelJournalEntryInput;
}

/** "Ghi đảo": the original, and what the dialog sends. */
export interface IReverseJournalEntryVariables {
  id: string;
  input: IReverseJournalEntryInput;
}

export interface IReverseJournalEntryRequest extends IReverseJournalEntryVariables {
  /** The same one each time the same reversal is sent, so that one sent twice is made once. */
  idempotencyKey: string;
}

/** One line of "Lịch sử sửa" of one entry. */
export interface IJournalRevisionRef {
  entryId: string;
  revisionNo: number;
}

export interface IAttachJournalFilesVariables {
  id: string;
  input: IAttachJournalFilesInput;
}

export interface IDetachJournalFileVariables extends IJournalAttachmentRef {
  input: IDetachJournalFileInput;
}

export interface IUpdateJournalAttachmentVariables extends IJournalAttachmentRef {
  input: IUpdateJournalAttachmentInput;
}

export interface IAmendCheckOptions {
  /**
   * `false`: nothing is asked until `refetch` is called, as a button does when pressed (chốt 6a
   * A3). Left out, the check is read with the page, as the page "Sửa" needs it.
   */
  enabled?: boolean;
  /** Of the entry on screen: once it changed, the check is refused as such (UC 4.5 4b). */
  version?: number;
}
