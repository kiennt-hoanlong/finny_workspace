/**
 * FIN-13 UC 4.7: `GET /journal-entries/:id`, the entry as its own page shows it, whatever its
 * status. The form that edits a draft reads the same route.
 */
import type { IAccountingOverviewPeriod } from './accounting-overview';
import type { TEntryImportMark } from './entry-import';
import type { EJournalEntryKind, EJournalEntryStatus, IJournalIssue } from './journal-entry';
import type { IJournalEntry } from './journal-entry-api';

/**
 * What the reader may do with the entry right now. The server has weighed everything: the status
 * and kind of the entry, the reader's permissions, whether the company still operates, whether the
 * period is locked. The page shows a button only for what is listed.
 */
export const EJournalEntryAction = {
  Print: 'PRINT',
  /** "Nhân bản". */
  Duplicate: 'DUPLICATE',
  EditDraft: 'EDIT_DRAFT',
  DeleteDraft: 'DELETE_DRAFT',
  Post: 'POST',
  /** "Sửa" of a posted entry (QT-19). */
  Amend: 'AMEND',
  Cancel: 'CANCEL',
  /** "Ghi đảo". */
  Reverse: 'REVERSE',
  /** "Lập lại bút toán đúng", of an entry that was reversed or cancelled. */
  Redo: 'REDO',
  /** Add or remove a file of a posted entry. */
  Attach: 'ATTACH',
  /** "Sửa chỉ tiêu" of the cash-flow lines. */
  EditCashFlow: 'EDIT_CASH_FLOW',
} as const;

export type EJournalEntryAction = (typeof EJournalEntryAction)[keyof typeof EJournalEntryAction];

/** How another entry is tied to the one on the page. */
export const EJournalEntryRelation = {
  /** The entry this reversal reverses. */
  Original: 'ORIGINAL',
  /** The reversal of this entry, a draft one too. */
  Reversal: 'REVERSAL',
  /** The entry this one was filled from. */
  CopySource: 'COPY_SOURCE',
  /** An entry filled from this one: a duplicate, or "Lập lại bút toán đúng". */
  Copy: 'COPY',
} as const;

export type EJournalEntryRelation =
  (typeof EJournalEntryRelation)[keyof typeof EJournalEntryRelation];

export interface IRelatedJournalEntry {
  relation: EJournalEntryRelation;
  id: string;
  /** `null` while the related entry is a draft. */
  entryNumber: string | null;
  status: EJournalEntryStatus;
  kind: EJournalEntryKind;
  postingDate: string;
  /** The basis of a reversal; `null` for the other relations. */
  reason: string | null;
}

/** The payroll file an entry was made from (UC 4.16). */
export interface IJournalEntryPayrollImport {
  id: string;
  /** `YYYY-MM`. */
  salaryMonth: string;
}

/** A line that came from a row of a file of catch-up entries (UC 4.17). */
export interface IJournalEntryImportLine {
  lineId: string;
  rowNo: number;
  /** Of the old books; `null` when the file does not say. */
  misaAccountCode: string | null;
}

/** What the file of a draft named that Finny could not take, until the draft has it. */
export type TJournalEntryImportMark = TEntryImportMark & {
  id: string;
  /** `null`: about the entry itself. */
  lineId: string | null;
  /** The file of `rowNo`, unless it is the one the entry was made from. */
  fileName: string | null;
  /** "Đã kiểm, bỏ dấu": the draft may well be complete without it. */
  canBeDismissed: boolean;
};

/**
 * What else keeps a draft made of a file from being posted, as the checks of the posting find it: a
 * box the file left empty, first of all (UC 4.17, 2m to 2p).
 */
export interface IJournalEntryImportIssue {
  /** `null`: about the entry itself, or a line the reader only sees in a total. */
  lineId: string | null;
  /** The row at fault; for the whole draft, or a line typed since, the first row of its document. */
  rowNo: number;
  /** The file of `rowNo`, unless it is the one the entry was made from. */
  fileName: string | null;
  issue: IJournalIssue;
}

/** What the entry has from files of catch-up entries, that of its import or those merged into it. */
export interface IJournalEntryImportOrigin {
  lines: IJournalEntryImportLine[];
  marks: TJournalEntryImportMark[];
  /** Of a draft, what its marks do not say. */
  issues: IJournalEntryImportIssue[];
  /**
   * How many places of the draft are to be completed before it can be posted, as many as its import
   * counts of it. A mark on a due date is not one: the posting works the date out.
   */
  openCount: number;
}

export interface IJournalEntryDetail extends IJournalEntry {
  /** The period of the posting date. */
  period: IAccountingOverviewPeriod;
  /** Posted or changed after the last export to MISA of its period: "Cần xuất lại". */
  needsMisaReexport: boolean;
  related: IRelatedJournalEntry[];
  payrollImport: IJournalEntryPayrollImport | null;
  /** `null` for an entry of no import, no line of which came from a file. */
  entryImport: IJournalEntryImportOrigin | null;
  allowedActions: EJournalEntryAction[];
}
