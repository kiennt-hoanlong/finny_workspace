/**
 * FIN-13 UC 4.18 to 4.20: the MISA version of the books, a copy of the original ones that the
 * accountants fit to what MISA holds. Every entry on the books is in it, under its own number and
 * as the original says until someone edits it there. The original never changes with it.
 */
import type { IJournalEntry, IJournalEntryInput } from './journal-entry-api';
import type { IJournalEntryDetail } from './journal-entry-detail';
import type { IUserRef } from './user';

/** What the box "Version" of the books chooses. */
export const EBooksVersion = {
  /** "Version gốc". */
  Original: 'ORIGINAL',
  /** "Version MISA". */
  Misa: 'MISA',
} as const;

export type EBooksVersion = (typeof EBooksVersion)[keyof typeof EBooksVersion];

/** Whether an entry of the MISA version is ready to be exported. */
export const EMisaEntryState = {
  /** "Chưa chốt". */
  Open: 'OPEN',
  /** "Đã chốt". */
  Closed: 'CLOSED',
} as const;

export type EMisaEntryState = (typeof EMisaEntryState)[keyof typeof EMisaEntryState];

/** What an entry of the MISA version may be marked with, several at once. */
export const EMisaEntryLabel = {
  /** "Đã sửa khác version gốc". */
  Edited: 'EDITED',
  /** "Để lại, chưa chốt". */
  LeftOpen: 'LEFT_OPEN',
  /** "Version gốc đã đổi, kiểm lại": the original changed after the entry was edited here. */
  OriginalChanged: 'ORIGINAL_CHANGED',
  /** "Cần xuất lại". */
  NeedsReexport: 'NEEDS_REEXPORT',
} as const;

export type EMisaEntryLabel = (typeof EMisaEntryLabel)[keyof typeof EMisaEntryLabel];

export interface IMisaEntryStanding {
  state: EMisaEntryState;
  /** In the order of `EMisaEntryLabel`. */
  labels: EMisaEntryLabel[];
}

/** What is done to an entry of the MISA version, one at a time. */
export const EMisaEntryAction = {
  /** "Sửa". */
  Edit: 'EDIT',
  /** "Giữ bản đã sửa". */
  Keep: 'KEEP',
  /** "Lấy theo version gốc". */
  TakeOriginal: 'TAKE_ORIGINAL',
} as const;

export type EMisaEntryAction = (typeof EMisaEntryAction)[keyof typeof EMisaEntryAction];

/** What a page read of an entry, sent back with every write: anything else is `MISA_ENTRY_CHANGED`. */
export interface IMisaEntryRead {
  /** Moves with every change made to the entry in the MISA version. */
  version: number;
  /** Moves with every amendment of the original, and with its cancellation. */
  originalChanges: number;
}

/** `GET /journal-entries/:id/misa-version`. */
export interface IMisaEntryDetail extends IMisaEntryRead {
  /**
   * The entry with the content it has in the MISA version. `cashFlowLines` and `allowedActions` are
   * empty: they are matters of the original alone. What an edit does not touch is still that of the
   * original: `status`, `version`, `revisionCount`, `documentNumberSource`, `exchangeRate` (the
   * rates of the MISA version are on the lines).
   */
  entry: IJournalEntryDetail;
  standing: IMisaEntryStanding;
  /** The original as it is now, only under `ORIGINAL_CHANGED`: the two are compared (UC 4.20). */
  original: IJournalEntry | null;
  /** What the reader may do with the entry right now, everything weighed. */
  allowedActions: EMisaEntryAction[];
}

/**
 * What an edit changes (UC 4.18): all of the entry but its number and its company. The document
 * number is typed, whatever gave that of the original, and no sequence moves. Rates are sent on the
 * lines alone.
 */
export type TMisaEntryInput = Omit<
  IJournalEntryInput,
  | 'exchangeRate'
  | 'documentNumberSource'
  | 'expectedDocumentNumber'
  | 'templateId'
  | 'cashFlowOverrides'
>;

/**
 * The body of `PUT /journal-entries/:id/misa-version`. Lines carry the `id` they were read with,
 * to tell the ones kept from the new ones; the server writes them all anew.
 *
 * Refused with `JOURNAL_ENTRY_POST_BLOCKED` (`details`: everything wrong at once),
 * `JOURNAL_ENTRY_NO_CHANGE`, `MISA_ENTRY_CHANGED`, `MISA_ENTRY_CHANGED_BY_YOU`,
 * `MISA_ENTRY_NEEDS_REVIEW`, `MISA_ENTRY_NOT_FOUND`.
 */
export interface IEditMisaEntryInput extends IMisaEntryRead {
  entry: TMisaEntryInput;
}

/** The answer of `POST /journal-entries/:id/misa-version/take-original`. */
export interface IMisaEntryTaken {
  /** `null`: the original is cancelled, so the entry left the MISA version (UC 4.20 bước 4). */
  detail: IMisaEntryDetail | null;
}

/** `GET /journal-entries/:id/misa-version/history` answers a list of these, newest first. */
export interface IMisaEntryHistoryLine {
  /** The line of the audit log. */
  id: string;
  action: EMisaEntryAction;
  actor: IUserRef | null;
  at: string;
}
