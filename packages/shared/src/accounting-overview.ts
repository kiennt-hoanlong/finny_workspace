import type { EReconciliationRunKind } from './ledger-check';

/**
 * FIN-13 UC 4.7 bước 12: the "Kế toán" landing page (Figma 385:700), the way to the screens of the
 * group. Every figure is of the working company. Dates are calendar days, `yyyy-mm-dd`.
 */

/** A monthly period, as every screen of the group offers it. */
export interface IAccountingOverviewPeriod {
  id: string;
  /** The year of the fiscal year it is of, such as 2027. */
  fiscalYear: number;
  startDate: string;
  endDate: string;
  isLocked: boolean;
}

export interface IAccountingOverviewReconciliation {
  /** The last run that finished, of any kind; `null` before the first one. */
  lastRun: { kind: EReconciliationRunKind; finishedAt: string } | null;
  /**
   * What "Dòng chưa xử lý" of UC 4.13 lists and nobody has resolved: one for each period, account
   * and party, however many runs found it. The same count as the tab shows.
   */
  openDiscrepancyCount: number;
}

/** The days whose payroll and entries are entered after the fact (QT-82). */
export interface IAccountingCatchUpRange {
  from: string;
  to: string;
}

export interface IAccountingOverview {
  /** The periods of the company from its first one on Finny, newest first. */
  periods: IAccountingOverviewPeriod[];
  /** The period today falls in, else the nearest one; `null` without any period. */
  currentPeriodId: string | null;
  /** Entries still in draft (QT-06). */
  draftCount: number;
  reconciliation: IAccountingOverviewReconciliation;
  /** `null` for a company whose first period on Finny is not before the cut-over. */
  catchUp: IAccountingCatchUpRange | null;
  /** Payroll files of the catch-up months that were taken in (UC 4.16), cancelled ones too. */
  payrollImportCount: number;
  /** Files of entries of the catch-up periods that were taken in. */
  entryImportCount: number;
}
