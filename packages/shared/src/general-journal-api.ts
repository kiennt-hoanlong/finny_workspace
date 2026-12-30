/**
 * FIN-13 UC 4.7: what the routes of "Sổ Nhật ký chung" take and answer: the journal itself, the tab
 * of the entries that are not on the books, and the change history of one entry. Amounts in dong
 * are whole numbers. A day is `YYYY-MM-DD`; a moment is an ISO 8601 string.
 */
import { EAuditAction } from './audit-log';
import { EJournalEntryStatus } from './journal-entry';

import type { IPaginationMeta } from './api-response';
import type { EJournalEntryKind } from './journal-entry';
import type {
  EBooksVersion,
  EMisaEntryLabel,
  EMisaEntryState,
  IMisaEntryStanding,
} from './misa-version';
import type { ICodedRef } from './partner';
import type { IUserRef } from './user';

/** The lists of this group are paged by this many rows: the routes take a page, not a size. */
export const GENERAL_JOURNAL_PAGE_SIZE = 50;
/** Ours: the spec sets no limit to what the search box takes. */
export const GENERAL_JOURNAL_SEARCH_MAX_LENGTH = 100;

/** QT-06: the statuses an entry is on the books with. */
export const ON_BOOK_ENTRY_STATUSES = [
  EJournalEntryStatus.Posted,
  EJournalEntryStatus.Reversed,
] as const;

export type TOnBookEntryStatus = (typeof ON_BOOK_ENTRY_STATUSES)[number];

/** QT-06: the statuses that keep an entry out of the journal, the ledger and the balances. */
export const OFF_BOOK_ENTRY_STATUSES = [
  EJournalEntryStatus.Draft,
  EJournalEntryStatus.Cancelled,
] as const;

export type TOffBookEntryStatus = (typeof OFF_BOOK_ENTRY_STATUSES)[number];

/**
 * `GET /general-journal` (UC 4.7 bước 2 and 8). Every filter is optional. The lines come in the
 * order of QT-38: posting date, entry number, line number.
 */
export interface IGeneralJournalQuery {
  /** From 1. */
  page?: number;
  /** One period. Without it and without a range of days: the period today falls in. */
  periodId?: string;
  /** A range of days, both included, instead of a period. */
  from?: string;
  to?: string;
  /** Looked for in the entry number, the document number and the description. */
  q?: string;
  status?: TOnBookEntryStatus;
  kind?: EJournalEntryKind;
  documentTypeId?: string;
  /** The lines of the account and of every one below it, as in its ledger. */
  accountId?: string;
  /** Counts the lines posted for the partners merged into it, as "Sổ chi tiết" does (QT-37). */
  partnerId?: string;
  /** Not applied to payroll lines for a caller who may not read them (QT-59 d). */
  employeeId?: string;
  createdById?: string;
  /** `true`: only the lines of entries marked "Thiếu tệp" (QT-11 e). */
  missingAttachment?: boolean;
  /** `true`: only the lines of entries marked "Cần xuất lại" (FIN-02 QT-89 m). */
  needsMisaReexport?: boolean;
  /** Left out: the original books. */
  version?: EBooksVersion;
  /** The two below only go with the MISA version (UC 4.18 bước 1). */
  misaState?: EMisaEntryState;
  misaLabel?: EMisaEntryLabel;
}

/** One line of a posted entry, as a row of the journal (mẫu S03a-DN). */
export interface IGeneralJournalLine {
  entryId: string;
  entryNumber: string;
  /**
   * Its rank in the entry; with `entryId`, what tells the rows apart. On payroll lines the caller
   * may not read: the rank of the row that sums one account.
   */
  lineNo: number;
  /**
   * The id of the journal line, which the page of its entry brings out (UC 4.9 bước 3). A row that
   * sums payroll lines has the id of the first, as on that page.
   */
  lineId: string;
  postingDate: string;
  documentNumber: string;
  documentDate: string;
  /** Of the line, else of its entry. `null` exactly when `payrollMasked`. */
  description: string | null;
  account: ICodedRef;
  /** The accounts of the other side, such as "6427, 133" (QT-16). */
  contraAccountText: string;
  /** One of the two is 0. */
  debit: number;
  credit: number;
  /** "Ngày ghi sổ thực": the moment the entry was posted, which may be after its posting date. */
  postedAt: string;
  /** The entry needs a file and has none (QT-11 e). */
  missingAttachment: boolean;
  /** The entry was amended after an export to MISA held it (FIN-02 QT-89 m). */
  needsMisaReexport: boolean;
  /** QT-59 d: the payroll lines of the entry on this account, summed into this row. */
  payrollMasked: boolean;
  /** How the entry stands in the MISA version; `null` when the journal is that of the original. */
  misa: IMisaEntryStanding | null;
}

/** The `meta` of `GET /general-journal`: the page, and what the journal says as a whole. */
export interface IGeneralJournalMeta extends IPaginationMeta {
  /** The days the lines are of: those of the period, or the range asked for. */
  range: { from: string; to: string };
  /** Over every line the filters keep, not only those of the page. */
  totalDebit: number;
  totalCredit: number;
  /**
   * It has the pay lines the reader may not see of every employee, though one employee was asked
   * for: that filter never narrows such lines (QT-59 d). The same whoever was asked for.
   */
  includesHiddenPay: boolean;
  /**
   * Entries of the company marked "Cần xuất lại", cancelled ones included, whatever the filters
   * (UC 4.7, 11b).
   */
  needsMisaReexportCount: number;
  /** `false`: the company has no entry at all, in any status (UC 4.7, 8a). */
  companyHasEntries: boolean;
  /**
   * The caller may export to MISA: the export cell of FIN-02, the view cell of FIN-13, and a role
   * that reads payroll.
   */
  canExportMisa: boolean;
}

/** `GET /journal-entries` (UC 4.7 bước 10): the tab "Bút toán nháp và đã hủy". */
export interface IJournalEntryListQuery {
  /** From 1. */
  page?: number;
  /** Left out: the drafts and the cancelled entries together. */
  status?: TOffBookEntryStatus;
  /** The fiscal year of the posting date, such as 2027. Left out: every year. */
  fiscalYear?: number;
  /** One accounting period of the posting date (FIN-02 UC 4.4 3b). Left out: every period. */
  periodId?: string;
  /** Looked for in the entry number, the document number and the description. */
  q?: string;
}

/**
 * A row of that tab. The server orders them: the drafts, the newest posting date on top, then the
 * cancelled entries by number.
 */
export interface IJournalEntryListItem {
  id: string;
  status: TOffBookEntryStatus;
  /** `null` on a draft; a cancelled entry keeps the number it was posted under (QT-28). */
  entryNumber: string | null;
  postingDate: string;
  documentNumber: string | null;
  /** On a draft the system will number: the number its form showed. */
  expectedDocumentNumber: string | null;
  /** `null` exactly when `payrollMasked`. */
  description: string | null;
  totalAmount: number;
  /** The three below are set exactly when `status` is `CANCELLED`. */
  cancelledBy: IUserRef | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  /** Cancelled after an export to MISA held it (QT-28 f). */
  needsMisaReexport: boolean;
  /** QT-59 d: a payroll entry whose text the caller may not read. */
  payrollMasked: boolean;
}

/** What the audit log holds about an entry itself: the milestones of its change history. */
export const EJournalHistoryAction = {
  Create: EAuditAction.Create,
  /** A draft saved again. */
  Update: EAuditAction.Update,
  Post: EAuditAction.Post,
  /** "Sửa thẳng" (QT-19). */
  AmendPosted: EAuditAction.AmendPosted,
  Cancel: EAuditAction.Cancel,
  /** On the original, when a reversal of it is posted (QT-23). */
  Reverse: EAuditAction.Reverse,
  /** On the original, when that reversal is cancelled: it is posted again (UC 4.5). */
  CancelReversal: 'CANCEL_REVERSAL',
} as const;

export type EJournalHistoryAction =
  (typeof EJournalHistoryAction)[keyof typeof EJournalHistoryAction];

/** `GET /journal-entries/:id/history` (FIN-21 QT-12) answers a list of these, newest first. */
export interface IJournalHistoryEntry {
  /** The line of the audit log. */
  id: string;
  action: EJournalHistoryAction;
  /** `null` when the system acted on its own. */
  actor: IUserRef | null;
  at: string;
}
