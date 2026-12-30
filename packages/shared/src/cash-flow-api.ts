/**
 * FIN-13 UC 4.14: what the routes of "Dòng tiền" take and answer: the cash lines of one period or
 * more, one line with its group, and the three ways to change an indicator (QT-79). Amounts are
 * whole dong; a day is `YYYY-MM-DD`, a moment an ISO 8601 string. The list is paged by 50 rows.
 *
 * Only the cash lines of an entry posted or reversed, of an open period, can change; a reversal
 * follows its original and is never changed itself (M-18). The indicator chosen is a detail line
 * of B03, or "Không tính"; never "Chưa phân loại" again. Changing it moves no amount and no
 * checksum, and writes no revision of the entry.
 */
import { EApiErrorCode } from './api-error';
import { ECashFlowClassification } from './cash-flow';

import type { IAccountingOverviewPeriod } from './accounting-overview';
import type { IPaginationMeta } from './api-response';
import type { ECashFlowDirection, ECashFlowIndicatorSource } from './cash-flow';
import type { ICashFlowLine } from './journal-entry-api';
import type { ILedgerLineEntry } from './ledger-api';
import type { ICodedRef } from './partner';
import type { IUserRef } from './user';

/** The rows of one page of route 6.1. */
export const CASH_FLOW_LINES_PAGE_SIZE = 50;

/** The periods one list takes: ten years of months, an address any proxy lets through. */
export const CASH_FLOW_PERIODS_MAX = 120;

/** DB `cash_flow_lines.editReason`: the longest "Lý do" of a change. Not required (G6 mục 8). */
export const CASH_FLOW_REASON_MAX_LENGTH = 255;

/** What a user may set a cash line to (QT-79): an indicator, or "Không tính". */
export const CASH_FLOW_CHOSEN_CLASSIFICATIONS = [
  ECashFlowClassification.Classified,
  ECashFlowClassification.Excluded,
] as const;

export type TCashFlowChosenClassification = (typeof CASH_FLOW_CHOSEN_CLASSIFICATIONS)[number];

/** An indicator chosen, or "Không tính". */
export interface ICashFlowIndicatorChoice {
  classification: TCashFlowChosenClassification;
  /**
   * Set exactly when `CLASSIFIED`: a line of B03 that is not a total (`isTotal` of the lookups),
   * else `CASH_FLOW_INDICATOR_IS_TOTAL`. `null` with `EXCLUDED`.
   */
  indicatorId: string | null;
}

/**
 * The value of the filter "Chỉ tiêu" for the lines without an indicator (chốt 6b A7). Any other
 * value is the id of an indicator.
 */
export const CASH_FLOW_INDICATOR_FILTERS = [
  ECashFlowClassification.Unclassified,
  ECashFlowClassification.Excluded,
] as const;

/** `GET /cash-flow-lines` (route 6.1): the cash lines of one period or more (UC 4.14, bước 2). */
export interface ICashFlowLineListQuery {
  /** The key is sent once per period, up to `CASH_FLOW_PERIODS_MAX`; one at least. */
  periodId: string[];
  /** From 1. */
  page?: number;
  /** An indicator id, or one of `CASH_FLOW_INDICATOR_FILTERS`. Left out: every line. */
  indicator?: string;
  /** "Nguồn chỉ tiêu". */
  source?: ECashFlowIndicatorSource;
  /** "Nguồn tiền": the id of the fund source. */
  cashSourceId?: string;
  /** `true`: only money moved between companies of the group ("Chỉ dòng tiền nội bộ"). */
  internal?: boolean;
}

/** The period of a cash line: its name is `formatMonth(startDate)`. */
export type TCashFlowPeriod = Pick<
  IAccountingOverviewPeriod,
  'id' | 'startDate' | 'endDate' | 'isLocked'
>;

/** A row of the list (chốt 6b A2, A3). */
export interface ICashFlowLineView {
  id: string;
  version: number;
  postingDate: string;
  /** The entry the row links to. */
  entry: ILedgerLineEntry;
  /** Of the line on the cash account, else of its entry. `null` exactly when `payrollMasked`. */
  description: string | null;
  /** "Tài khoản tiền": "1121 VCB-HL" is the code of the account, then of `cashSource`. */
  cashAccount: ICodedRef;
  /** `null` when the line names no fund source (chốt 6b L3). */
  cashSource: ICodedRef | null;
  /** "Tài khoản đối ứng", such as "331" or "6427, 1331" (QT-16). */
  contraAccountText: string;
  /** "Tiền vào" or "Tiền ra". */
  direction: ECashFlowDirection;
  amount: number;
  classification: ECashFlowClassification;
  /** `null` unless `classification` is `CLASSIFIED`. */
  indicator: ICodedRef | null;
  source: ECashFlowIndicatorSource;
  /** "Nội bộ": the other side is a company of the group (worked out when read). */
  isInternal: boolean;
  period: TCashFlowPeriod;
  /**
   * The line itself may change now: its entry is posted or reversed, is not a reversal, and its
   * period is open. Whether the reader may post ("Ghi sổ") the page checks itself (chốt 6b A3).
   */
  canEdit: boolean;
  /** QT-59 d: a payroll entry whose text the caller may not read. The amount stays. */
  payrollMasked: boolean;
}

/** The lines left "Chưa phân loại": how many, and what they add up to, money in and out alike. */
export interface ICashFlowUnclassified {
  count: number;
  amount: number;
}

/** What one open period still has to classify: a yellow callout of its own (UC 4.14, bước 1). */
export interface ICashFlowUnclassifiedPeriod extends ICashFlowUnclassified {
  period: TCashFlowPeriod;
}

/** The `meta` of route 6.1: the page, and what its periods still have to classify. */
export interface ICashFlowLineListMeta extends IPaginationMeta {
  /** Over every period asked for, whatever the other filters (chốt 6b A8). */
  unclassified: ICashFlowUnclassified;
  /** The same by period, oldest first: those still open that have such a line. */
  unclassifiedByPeriod: ICashFlowUnclassifiedPeriod[];
}

/** Why the system gave a line the indicator it first had (FIN-02 QT-90, QT-92). */
export const ECashFlowAssignmentBasis = {
  /** A row of the cash flow mapping matched: "dòng nối 331 khớp". */
  Mapping: 'MAPPING',
  /** The module of the voucher chose it, from Release 1. */
  Module: 'MODULE',
  /** The rule on exchange differences of an entry in a foreign currency, without a mapping row. */
  ForeignCurrency: 'FOREIGN_CURRENCY',
  /** Nothing matched: the line was left "Chưa phân loại". */
  NoMatch: 'NO_MATCH',
} as const;

export type ECashFlowAssignmentBasis =
  (typeof ECashFlowAssignmentBasis)[keyof typeof ECashFlowAssignmentBasis];

/** What the system chose when the entry was posted, kept to say why (chốt 6b A4). */
export interface ICashFlowAutoAssignment {
  classification: ECashFlowClassification;
  indicator: ICodedRef | null;
  basis: ECashFlowAssignmentBasis;
  /** The labels of the mapping rows that matched, as they read then. Empty unless `MAPPING`. */
  mappingLabels: string[];
}

/** One part of a line split by hand, as the split box lists it. */
export type TCashFlowPart = Pick<
  ICashFlowLine,
  'id' | 'version' | 'partNo' | 'amount' | 'classification' | 'indicator'
>;

/** The line on the cash account a cash line is a part of, and all of its parts (chốt 6b A5). */
export interface ICashFlowGroup {
  /** What the parts add up to: the amount a split must keep. */
  amount: number;
  /** By `partNo`. One part when the group was never split. */
  parts: TCashFlowPart[];
}

/**
 * `GET /cash-flow-lines/:id` (route 6.5, chốt 6b A5): what the box "Sửa chỉ tiêu lưu chuyển tiền"
 * reads each time it opens, from the list or from the page of the entry.
 */
export interface ICashFlowLineDetail extends ICashFlowLineView {
  /** "Chỉ tiêu đang gắn", and why. */
  assignment: ICashFlowAutoAssignment;
  /** The three are set exactly when `source` is `ACCOUNTANT`. */
  editedBy: IUserRef | null;
  editedAt: string | null;
  editReason: string | null;
  group: ICashFlowGroup;
}

/** A cash line as it was read: a write on it sends the `version` it read. */
export interface ICashFlowLineRef {
  id: string;
  version: number;
}

/**
 * The body of `PATCH /cash-flow-lines/:id` (route 6.2). Answers with the row, and writes nothing
 * when the line already stands as the caller sends it again. Refused with `CASH_FLOW_LINE_STALE`,
 * `CASH_FLOW_LINE_CHANGED_BY_YOU`, `JOURNAL_ENTRY_CHANGED`, `JOURNAL_ENTRY_CHANGED_BY_YOU`,
 * `CASH_FLOW_LINE_NOT_FOUND`, `CASH_FLOW_ENTRY_NOT_POSTED`, `CASH_FLOW_ENTRY_IS_REVERSAL`,
 * `CASH_FLOW_INDICATOR_IS_TOTAL`, `PERIOD_LOCKED`.
 */
export interface IUpdateCashFlowLineInput extends ICashFlowIndicatorChoice {
  version: number;
  reason: string | null;
}

/** A part of a split. */
export interface ICashFlowSplitPartInput extends ICashFlowIndicatorChoice {
  amount: number;
}

/**
 * The body of `POST /cash-flow-lines/:id/split` (route 6.3): the parts replace the whole group.
 * Answers with the rows of the new parts, by `partNo`. Refused as 6.2, and with
 * `CASH_FLOW_SPLIT_MISMATCH` when the parts do not add up to the group.
 */
export interface ISplitCashFlowLineInput {
  /** Every part the group has now, as read: one of them moved is refused as a line of 6.2 is. */
  current: ICashFlowLineRef[];
  /** One or more (chốt 6b A13): one part undoes the split. */
  parts: ICashFlowSplitPartInput[];
  reason: string | null;
}

/** The body of `POST /cash-flow-lines/bulk-assign` (route 6.4, chốt 6b A10). */
export interface IBulkAssignCashFlowInput extends ICashFlowIndicatorChoice {
  items: ICashFlowLineRef[];
  reason: string | null;
}

/** Why bulk assignment left a line as it was (chốt 6b A9): the code the line alone would get. */
export const ECashFlowSkipReason = {
  /** UC 4.14, 5a: "BT-2026-00110 thuộc kỳ 12/2026 đã khóa". */
  PeriodLocked: EApiErrorCode.PeriodLocked,
  LineStale: EApiErrorCode.CashFlowLineStale,
  LineNotFound: EApiErrorCode.CashFlowLineNotFound,
  EntryIsReversal: EApiErrorCode.CashFlowEntryIsReversal,
  EntryNotPosted: EApiErrorCode.CashFlowEntryNotPosted,
} as const;

export type ECashFlowSkipReason = (typeof ECashFlowSkipReason)[keyof typeof ECashFlowSkipReason];

/** A line bulk assignment left as it was. */
export interface ICashFlowSkippedLine {
  id: string;
  reason: ECashFlowSkipReason;
  /** `null` when the line is gone (`CASH_FLOW_LINE_NOT_FOUND`). */
  entryNumber: string | null;
  period: TCashFlowPeriod | null;
  /** Of a `CASH_FLOW_LINE_STALE`: the caller changed it, in another tab, and not someone else. */
  changedByYou: boolean;
}

/** The answer of route 6.4: both figures are told, never one "done" (G6 mục 8). */
export interface IBulkAssignCashFlowResult {
  /** The lines changed, at their new version. */
  updated: ICashFlowLineRef[];
  skipped: ICashFlowSkippedLine[];
}
