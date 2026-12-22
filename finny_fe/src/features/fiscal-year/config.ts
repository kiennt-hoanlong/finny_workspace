import { ECashFlowClassification, EFiscalYearFileKind, EJournalEntryStatus } from '@finny/shared';

import { APP_PATHS } from '@/constants';
import { BACKEND_PROXY_PATH } from '@/lib';

/** Where the fiscal years live: under "Danh mục", so the side menu marks that module. */
export const FISCAL_YEARS_PATH = APP_PATHS.fiscalYears;

/** The periods of one year: "Danh mục › Năm và kỳ › 2027". */
export const composeFiscalYearPath = (id: string): string =>
  `${FISCAL_YEARS_PATH}/${encodeURIComponent(id)}`;

/** The search param that names the year selected on the list (QT-93 a, b). */
export const SELECTED_FISCAL_YEAR_PARAM = 'year';

/** The search param that names the period selected on the list of a year (QT-93 a). */
export const SELECTED_PERIOD_PARAM = 'period';

const FILE_SEGMENTS: Record<EFiscalYearFileKind, string> = {
  [EFiscalYearFileKind.TaxNotice]: 'tax-notice',
  [EFiscalYearFileKind.Statements]: 'statements',
};

/**
 * Where the browser downloads a file of a saved year from. A plain link: the same-origin
 * pass-through adds the session to it as to any read.
 */
export const composeFiscalYearFileUrl = (id: string, kind: EFiscalYearFileKind): string =>
  `${BACKEND_PROXY_PATH}/fiscal-years/${encodeURIComponent(id)}/files/${FILE_SEGMENTS[kind]}`;

/** Where a statements file "Đã thay" downloads from (QT-87 c). */
export const composeReplacedFileUrl = (id: string, fileId: string): string =>
  `${BACKEND_PROXY_PATH}/fiscal-years/${encodeURIComponent(id)}/replaced-files/${encodeURIComponent(fileId)}`;

/**
 * Khóa 3b: the drafts of FIN-13 ("Bút toán nháp và đã hủy" of "Sổ sách"), on the fiscal year and
 * the one period, drafts only (`period` and `status`, read from the address only).
 */
export const composeDraftEntriesPath = (year: number, periodId: string): string =>
  `${APP_PATHS.journalDrafts}?${new URLSearchParams({
    year: String(year),
    period: periodId,
    status: EJournalEntryStatus.Draft,
  }).toString()}`;

/** Khóa 3h: "Sổ Nhật ký chung" of FIN-13, where the open data incidents are named. */
export const INCIDENTS_PATH = APP_PATHS.journal;

/**
 * Khóa 3d: "Đối soát số dư" open on the run "Khóa kỳ" started, with the search param
 * `reconciliationRunPath` of the journal feature writes (not imported: it reaches this one).
 */
export const composeReconciliationRunPath = (runId: string): string =>
  `${APP_PATHS.reconciliation}?${new URLSearchParams({ run: runId }).toString()}`;

/**
 * Khóa 4b: "Dòng tiền" of the period, on the lines still "Chưa phân loại" (FIN-13 UC 4.14), with
 * the search params `cashFlowPath` of the journal feature writes. That feature is not imported:
 * it reaches this one through the chart of accounts.
 */
export const composeUnclassifiedCashPath = (periodId: string): string =>
  `${APP_PATHS.cashFlow}?${new URLSearchParams({
    period: periodId,
    indicator: ECashFlowClassification.Unclassified,
  }).toString()}`;
