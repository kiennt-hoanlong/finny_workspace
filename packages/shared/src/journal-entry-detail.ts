/**
 * FIN-13 UC 4.7: `GET /journal-entries/:id`, the entry as its own page shows it, whatever its
 * status. The form that edits a draft reads the same route.
 */
import type { IAccountingOverviewPeriod } from './accounting-overview';
import type { EJournalEntryKind, EJournalEntryStatus } from './journal-entry';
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

export interface IJournalEntryDetail extends IJournalEntry {
  /** The period of the posting date. */
  period: IAccountingOverviewPeriod;
  /** Posted or changed after the last export to MISA of its period: "Cần xuất lại". */
  needsMisaReexport: boolean;
  related: IRelatedJournalEntry[];
  payrollImport: IJournalEntryPayrollImport | null;
  allowedActions: EJournalEntryAction[];
}
