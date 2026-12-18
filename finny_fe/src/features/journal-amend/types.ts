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

/** "Ghi sổ bút toán đảo": the original, and what the page sends. */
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
   * A3). Left out, the check is read with the page, as the pages "Sửa" and "Đảo" need it.
   */
  enabled?: boolean;
}
