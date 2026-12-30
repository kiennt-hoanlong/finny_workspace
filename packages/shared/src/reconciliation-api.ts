/**
 * FIN-13 UC 4.13: what the routes of "Đối soát số dư" take and answer. Amounts are whole dong. A
 * closing balance is a side and a size (`ISidedAmount`). Moments are ISO 8601 strings; a day
 * without a time is `YYYY-MM-DD`. Every list is paged by 50 rows.
 */
import type { IAccountingOverviewPeriod } from './accounting-overview';
import type { IPaginationMeta } from './api-response';
import type { ISidedAmount } from './journal-entry';
import type { ILedgerParty } from './ledger-api';
import type {
  EDiscrepancyResolution,
  EDiscrepancyStatus,
  EReconciliationRunKind,
  EReconciliationRunStatus,
} from './ledger-check';
import type { ICodedRef } from './partner';
import type { IUserRef } from './user';

/** "Số bị lệch" (QT-56 a): which figures of a line the ledger does not confirm. */
export const EDiscrepancyField = {
  Debit: 'DEBIT',
  Credit: 'CREDIT',
  Closing: 'CLOSING',
  /** The amounts in a foreign currency. The three pairs in dong may all agree. */
  Foreign: 'FOREIGN',
} as const;

export type EDiscrepancyField = (typeof EDiscrepancyField)[keyof typeof EDiscrepancyField];

/** Which lines of a run `GET /balance-reconciliation/runs/:id` lists. */
export const ERunDiscrepancyList = {
  /** The lines the run found. */
  Found: 'FOUND',
  /** The lines of earlier runs that the run closed (QT-58 b, c). */
  Closed: 'CLOSED',
} as const;

export type ERunDiscrepancyList = (typeof ERunDiscrepancyList)[keyof typeof ERunDiscrepancyList];

/** QT-58 a, QT-76 a: the longest "Ghi chú xử lý" and "Ghi chú nguyên nhân". */
export const DISCREPANCY_NOTE_MAX_LENGTH = 1000;
/** The most files one marking attaches. Each is at most `JOURNAL_ATTACHMENT_MAX_BYTES`. */
export const DISCREPANCY_ATTACHMENT_MAX_COUNT = 5;

/** A run as another record names it: "Hằng đêm 28/01/2027". */
export interface IReconciliationRunRef {
  id: string;
  kind: EReconciliationRunKind;
  startedAt: string;
  /** Who asked for it; `null` for a run the system started. */
  triggeredBy: IUserRef | null;
}

/** The run that closed a line: its note on the line is made from this. */
export interface IClosingRunRef extends IReconciliationRunRef {
  /**
   * "Ghi chú nguyên nhân" of a recalculation: its lines are closed with "Đã tính lại từ sổ: …"
   * (bước 11). `null` for a run that no longer found the line, whose name is the note.
   */
  note: string | null;
}

/** One row of `GET /balance-reconciliation/runs`, newest first. */
export interface IReconciliationRun extends IReconciliationRunRef {
  status: EReconciliationRunStatus;
  /** `null` while the run goes on. */
  finishedAt: string | null;
  /**
   * The lines the run found, as its notices count them: each employee is one, also for a caller who
   * has them in one row. `null` until it is done: a run that failed counted none.
   */
  discrepancyCount: number | null;
  /** Of those lines, the ones nobody has resolved. */
  openDiscrepancyCount: number;
  /** "Ghi chú nguyên nhân" of a recalculation (QT-76 a); `null` for the other kinds. */
  note: string | null;
}

/** `GET /balance-reconciliation/runs`. A filter left out keeps every run. */
export interface IReconciliationRunListQuery {
  page?: number;
  /** The first and the last day a run may have started on, in Vietnam time, both included. */
  from?: string;
  to?: string;
  kind?: EReconciliationRunKind;
  status?: EReconciliationRunStatus;
  /** "Chỉ lượt có dòng lệch chưa xử lý". */
  openOnly?: boolean;
}

/** The period of a line, named by the month of its first day and opened in the ledger by both. */
export type TDiscrepancyPeriod = Pick<IAccountingOverviewPeriod, 'id' | 'startDate' | 'endDate'>;

/** An evidence file of a marking, read with `GET .../discrepancies/:id/attachments/:attachmentId`. */
export interface IDiscrepancyAttachment {
  id: string;
  fileName: string;
  byteSize: number;
}

/**
 * "Chênh lệch" of each of the three pairs, signed: recomputed minus stored (QT-56 a). That of the
 * closing balance is on the side of the stored figure: stored "35.400.000 Có", recomputed
 * "35.200.000 Có" is -200000.
 */
export interface IDiscrepancyDifferences {
  debit: number;
  credit: number;
  closing: number;
}

/**
 * What a line and a row of "Dòng chưa xử lý" both say: whose balance, and how far off each of its
 * three pairs is (bước 7).
 */
export interface IDiscrepancySubject {
  period: TDiscrepancyPeriod;
  account: ICodedRef;
  /** `null` for the balance of the account itself, and when `payrollMasked`. */
  party: ILedgerParty | null;
  /**
   * The balance is of an employee and the caller does not see pay (QT-59 d). Who it is of is left
   * out, and the employees of one period and account are one row: what their lines add up to, pair by
   * pair, open while one of them is ("Che dòng lương").
   */
  payrollMasked: boolean;
  /** "Số bị lệch": the pairs that differ. */
  mismatchedFields: EDiscrepancyField[];
  storedDebit: number;
  recomputedDebit: number;
  storedCredit: number;
  recomputedCredit: number;
  storedClosing: ISidedAmount;
  recomputedClosing: ISidedAmount;
  differences: IDiscrepancyDifferences;
  /**
   * The one difference that stands for the line in a sentence: that of the closing balance when it
   * differs, else of the first pair that does, debit before credit.
   */
  difference: number;
  /** In the order they were attached. Empty until the line is marked with files. */
  attachments: IDiscrepancyAttachment[];
}

/** A line of a run: one balance the ledger does not confirm. */
export interface IBalanceDiscrepancy extends IDiscrepancySubject {
  id: string;
  status: EDiscrepancyStatus;
  /** `null` while the line is open; the four fields below as well. */
  resolution: EDiscrepancyResolution | null;
  /** What the person who marked it wrote. `null` for a line a run closed: `closedByRun` tells. */
  note: string | null;
  /** Who marked it. `null` for a line a run closed: nobody handled that one. */
  resolvedBy: IUserRef | null;
  resolvedAt: string | null;
  /** The recalculation that closed it, or the run that no longer found it. */
  closedByRun: IClosingRunRef | null;
}

export interface IBalanceDiscrepancyPage {
  items: IBalanceDiscrepancy[];
  meta: IPaginationMeta;
}

/** `GET /balance-reconciliation/runs/:id`: which lines, and which page of them. */
export interface IReconciliationRunDetailQuery {
  /** `FOUND` when left out. */
  list?: ERunDiscrepancyList;
  page?: number;
}

/**
 * `GET /balance-reconciliation/runs/:id`: a run with one page of its lines. Also what the screen
 * asks again while a recalculation is `RUNNING`.
 */
export interface IReconciliationRunDetail extends IReconciliationRun {
  /** The lines of earlier runs it closed, whatever list is asked for. */
  closedDiscrepancyCount: number;
  /** The periods that still have an open line of this run, oldest first: none can be locked. */
  openPeriods: TDiscrepancyPeriod[];
  discrepancies: IBalanceDiscrepancyPage;
}

/**
 * One row of `GET /balance-reconciliation/open-discrepancies`: the open lines of one period,
 * account and party, however many runs found the same difference. `meta.total` of the list is the
 * number on the tab, and the count of the "Kế toán" page.
 */
export interface IOpenDiscrepancyGroup extends IDiscrepancySubject {
  /**
   * The newest line of the group: its figures are the ones shown, and `resolve` takes its id. Of the
   * employees in one row (`payrollMasked`), the line that stands for them all.
   */
  discrepancyId: string;
  firstRun: IReconciliationRunRef;
  lastRun: IReconciliationRunRef;
}

export interface IOpenDiscrepancyListQuery {
  page?: number;
}

/**
 * `POST /balance-reconciliation/discrepancies/:id/resolve` (QT-58 a). Closes every open line of the
 * same period, account and party; for a caller who does not see pay, those of every employee when
 * the line is of one.
 */
export interface IResolveDiscrepancyInput {
  /** Required, at most `DISCREPANCY_NOTE_MAX_LENGTH`. */
  note: string;
  /** Files kept beforehand by `POST /balance-reconciliation/attachments/upload`; may be empty. */
  storedFileIds: string[];
}

export interface IResolvedDiscrepancies {
  /**
   * How many rows of "Dòng chưa xử lý" the marking closed: one for a period, an account and a party,
   * however many runs found it.
   */
  closedCount: number;
}

/**
 * `POST /balance-reconciliation/recalculate` (QT-76): answers at once with the run, `RUNNING`.
 * Takes no file.
 */
export interface IRecalculateBalancesInput {
  /** Required, at most `DISCREPANCY_NOTE_MAX_LENGTH`. */
  note: string;
}
