import type {
  ELockStatus,
  IAccountingPeriodView,
  IFiscalYearFile,
  IFiscalYearView,
} from './fiscal-year';
import type { ILedgerIncident } from './ledger-check';
import type { IStoredFileRef } from './stored-file';

/**
 * FIN-02 UC 4.4: locking and reopening a period, its history and "Kiểm tra sổ"; and the change of
 * a filled issue date that waits for the CEO (UC 4.3 ngoại lệ 3c). Periods are named `YYYY-MM`.
 */

/** Bảng 4.4 dòng 3: the reason of a lock or of a reopening made at once. */
export const PERIOD_LOCK_REASON_MAX_LENGTH = 1000;

/** A line of the lock history (QT-21). Matches the Prisma enum `PeriodLockAction`. */
export const EPeriodLockAction = {
  Lock: 'LOCK',
  Reopen: 'REOPEN',
  /** "Lấy mốc mới sau sự cố" (QT-22 i): needs the incidents of FIN-21, not written yet. */
  Rebaseline: 'REBASELINE',
} as const;

export type EPeriodLockAction = (typeof EPeriodLockAction)[keyof typeof EPeriodLockAction];

/**
 * The six conditions of QT-66, in the order the dialog numbers them 1 to 6. The letters of the
 * spec are only comments: they never show.
 */
export const EPeriodLockConditionCode = {
  /** (a) every earlier period of the company is locked (QT-18), 3a. */
  PreviousPeriodsLocked: 'PREVIOUS_PERIODS_LOCKED',
  /** (b) no draft entry is dated in the period, 3b. */
  NoDraftEntries: 'NO_DRAFT_ENTRIES',
  /** (d) the balance reconciliation found no open difference, 3d (FIN-13 UC 4.13). */
  BalancesReconciled: 'BALANCES_RECONCILED',
  /** (f) the company has a named chief accountant, 3f. */
  ChiefAccountantNamed: 'CHIEF_ACCOUNTANT_NAMED',
  /** (g) the CEO confirmed seeing the monthly exception report of the period, 3g (FIN-21). */
  ExceptionReportSeen: 'EXCEPTION_REPORT_SEEN',
  /** (h) no data incident is unresolved, 3h (FIN-21). */
  NoOpenIncident: 'NO_OPEN_INCIDENT',
} as const;

export type EPeriodLockConditionCode =
  (typeof EPeriodLockConditionCode)[keyof typeof EPeriodLockConditionCode];

/** One line of the lock dialog (3i). */
export interface IPeriodLockCondition {
  /** 1 to 6, as the dialog shows it. */
  number: number;
  code: EPeriodLockConditionCode;
  isMet: boolean;
  /**
   * What the message of a condition not met quotes, in its order. (a): the period, the earliest
   * earlier period still open. (b): the period, how many drafts. (f): the company's name. Empty
   * when met.
   */
  mentions: string[];
  /** Its source is not built yet (FIN-21 QT-40): shown met, as the story decided. Only (g). */
  isAwaitingSource: boolean;
  /**
   * 3i: where an unmet (a) is fixed, the earliest earlier period still open, for the link to its
   * year's period list. Left out on every other line.
   */
  blockingPeriod?: IBlockingPeriod;
  /**
   * On the (d) line, met or not: the reconciliation run as "Khóa kỳ" was pressed (3d). Not finished:
   * `mentions` [period]; finished with differences: `mentions` [company, how many].
   */
  reconciliation?: IPeriodReconciliationState;
  /** On the (h) line when unmet: the data incidents nobody resolved (3h). */
  openIncidents?: ILedgerIncident[];
}

/** FIN-13 QT-55: the run of the balance reconciliation a lock looks at. */
export interface IPeriodReconciliationState {
  /** For the link of 3d to the result of the run. */
  runId: string;
  /** `false`: the run failed or did not end in time (3d, second sentence). */
  isFinished: boolean;
  /** The balances it found off in the period or before it. */
  discrepancyCount: number;
}

/** The period that keeps another from locking (3a), with its year. */
export interface IBlockingPeriod {
  periodId: string;
  fiscalYearId: string;
  period: string;
}

/** QT-92: the cash lines of the period still "Chưa phân loại"; the total adds every amount. */
export interface IUnclassifiedCash {
  count: number;
  total: number;
}

/** The reopen request of the previous period a lock would make expire (4a, QT-20.3 c). */
export interface IExpiringReopenRequest {
  requestId: string;
  /** The period the request would reopen. */
  period: string;
}

/** An account of income, costs or results that still holds a balance when its year ends (4c). */
export interface IUnsettledAccount {
  accountId: string;
  code: string;
  /** In dong, always positive: which side it is on is not told. */
  balance: number;
}

/** What the "Khóa kỳ" dialog opens with (bước 3, 4, 3i, 4a, 4b, 4c). */
export interface IPeriodLockPreview {
  periodId: string;
  period: string;
  companyName: string;
  conditions: IPeriodLockCondition[];
  /** Every condition is met: the button "Khóa kỳ" is on. */
  areConditionsMet: boolean;
  /** 4b: `null` when no cash line of the period is "Chưa phân loại". */
  unclassifiedCash: IUnclassifiedCash | null;
  /** 4b: the link to the list of those cash lines shows to a holder of View on FIN-13. */
  canOpenUnclassifiedCash: boolean;
  /** 4a: `null` when no reopen request waits for the previous period. */
  expiringReopen: IExpiringReopenRequest | null;
  /** 4c: by code. Empty but for the last period of a fiscal year. */
  unsettledAccounts: IUnsettledAccount[];
}

/** Bước 4: the reason is optional; 4a must be confirmed when the preview named a request. */
export interface IPeriodLockInput {
  reason?: string | null;
  /**
   * 4a: the dialog showed the warning line of the expiring request and "Khóa kỳ" was pressed. A
   * safety flag: without it a waiting request refuses the lock.
   */
  isExpiryConfirmed?: boolean;
}

/**
 * Mở lại bước 3: the reason of the dialog "Mở lại kỳ" (up to 1.000 characters), or of the send
 * dialog when the CEO must confirm it (4a, up to 500, with its evidence files).
 */
export interface IPeriodReopenInput {
  reason: string;
  evidenceFileIds?: string[];
}

export const EPeriodReopenOutcome = {
  /** The period is open again (bước 4 to 6). */
  Reopened: 'REOPENED',
  /** A request waits for the CEO; the period stays locked (4a). */
  Requested: 'REQUESTED',
} as const;

export type EPeriodReopenOutcome = (typeof EPeriodReopenOutcome)[keyof typeof EPeriodReopenOutcome];

/** Bước 1: "Đang chờ Tổng giám đốc xác nhận mở lại" beside the status. */
export interface IPendingPeriodReopen {
  requestId: string;
  requesterName: string;
  /** Only the requester sees "Rút đề nghị". */
  canWithdraw: boolean;
}

/** What the caller may do on a row (bước 1, QT-67, kiểm thêm 3, 9, 12). */
export interface IAccountingPeriodRights {
  /** Holds "Khóa kỳ", the company is active and the period is open. */
  canLock: boolean;
  /**
   * Holds "Mở lại", the company is active, and the period is the last one locked, not locked from
   * the start and not waiting for a reopen request (1a, 1b, 2a, 2b).
   */
  canReopen: boolean;
  /** 4a: reopening it sends a request to the CEO instead (the send dialog, no "Mở lại kỳ"). */
  reopenNeedsApproval: boolean;
  /** Locked by someone, so it has a ledger hash to check. */
  canCheckLedger: boolean;
}

/** A row of the period list of a year (bước 1). */
export interface IAccountingPeriodListItem extends IAccountingPeriodView {
  /** Mã kiểm tra sổ of the current lock (QT-22 c); `null` while open or locked from the start. */
  ledgerHash: string | null;
  pendingReopen: IPendingPeriodReopen | null;
  rights: IAccountingPeriodRights;
}

/** Bước 1: the status filter. Left out: every period (the screen asks for OPEN first). */
export interface IAccountingPeriodListFilter {
  status?: ELockStatus;
}

export interface IPeriodReopenResult {
  outcome: EPeriodReopenOutcome;
  period: IAccountingPeriodListItem;
}

/** A line of "Lịch sử" (QT-21 a), the newest first. */
export interface IPeriodLockEventView {
  id: string;
  action: EPeriodLockAction;
  actorName: string;
  occurredAt: string;
  reason: string | null;
  ledgerHash: string | null;
  /** QT-92 d: what was left "Chưa phân loại" when it was locked; 0 on a reopening. */
  unclassifiedCashCount: number;
  unclassifiedCashTotal: number;
  /**
   * Lịch sử bước 2: a lock after which the books of the period itself are not what the lock before
   * it sealed. Another hash only because the period before changed does not count (QT-22 e).
   */
  isLedgerChanged: boolean;
}

/** What "Kiểm tra sổ" found (bước 4, 4a; issue #37, column "Chưa có FIN-21"). */
export const EPeriodLedgerCheckOutcome = {
  Matched: 'MATCHED',
  /** The books were changed outside Finny since the lock: the CEO was told (Bảng 3.1 dòng 4). */
  Changed: 'CHANGED',
} as const;

export type EPeriodLedgerCheckOutcome =
  (typeof EPeriodLedgerCheckOutcome)[keyof typeof EPeriodLedgerCheckOutcome];

/** "Kiểm tra sổ" (bước 3, 4, 4a). */
export interface IPeriodLedgerCheckResult {
  periodId: string;
  period: string;
  isMatched: boolean;
  outcome: EPeriodLedgerCheckOutcome;
  checkedAt: string;
}

/**
 * The period list of a year with one period selected, every status shown: where a notice about a
 * period leads (Bảng 3.1 dòng 4).
 */
export const accountingPeriodPagePath = (fiscalYearId: string, periodId: string): string =>
  `/catalogs/fiscal-years/${encodeURIComponent(fiscalYearId)}?status=all&period=${encodeURIComponent(periodId)}`;

/** UC 4.3 ngoại lệ 3c: a new issue date or statements file waiting for the CEO. */
export interface IPendingStatementsChange {
  requestId: string;
  fsIssuedOn: string | null;
  /** The file sent with the request; `null` when only the date changes. */
  fsFile: IFiscalYearFile | null;
  requesterName: string;
  canWithdraw: boolean;
}

/** QT-87 c: a statements file replaced once the CEO confirmed, kept as "Đã thay". */
export interface IReplacedFiscalYearFile extends IStoredFileRef {
  replacedAt: string;
}

/** A year with what waits for the CEO and the files it replaced. */
export interface IFiscalYearDetail extends IFiscalYearView {
  pendingStatementsChange: IPendingStatementsChange | null;
  replacedFsFiles: IReplacedFiscalYearFile[];
}
