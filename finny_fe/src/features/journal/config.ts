import { EBooksVersion, EJournalEntryStatus } from '@finny/shared';

import { APP_PATHS } from '@/constants';

import type { EJournalEntryCopyKind, ILedgerVersionAsk } from '@finny/shared';

/** The backend refuses the books to the user. */
export const FORBIDDEN_STATUS = 403;

/** The landing page of the "Kế toán" group. */
export const ACCOUNTING_PATH = APP_PATHS.ledger;

// "Sổ sách": each of its four tabs is a route.
export const JOURNAL_PATH = APP_PATHS.journal;
/** The "Bút toán nháp và đã hủy" tab (UC 4.7 bước 10). */
export const JOURNAL_DRAFTS_PATH = APP_PATHS.journalDrafts;
export const GENERAL_LEDGER_PATH = APP_PATHS.generalLedger;
export const SUB_LEDGER_PATH = APP_PATHS.subLedger;

// "Số dư".
export const TRIAL_BALANCE_PATH = APP_PATHS.trialBalance;
export const PARTY_BALANCES_PATH = APP_PATHS.partyBalances;

export const NEW_JOURNAL_ENTRY_PATH = APP_PATHS.journalEntryNew;
export const RECONCILIATION_PATH = APP_PATHS.reconciliation;
export const PAYROLL_IMPORTS_PATH = APP_PATHS.payrollImports;
export const ENTRY_IMPORTS_PATH = APP_PATHS.entryImports;
/** "Dòng tiền" (UC 4.14). */
export const CASH_FLOW_PATH = APP_PATHS.cashFlow;

// What the router matches. A link is made with the functions below.
export const JOURNAL_ENTRY_ROUTE = `${APP_PATHS.journalEntries}/:entryId`;
export const JOURNAL_ENTRY_EDIT_ROUTE = `${JOURNAL_ENTRY_ROUTE}/edit`;
/** "Sửa" of a posted entry (UC 4.5): not the form of a draft, whose fields and route differ. */
export const JOURNAL_ENTRY_AMEND_ROUTE = `${JOURNAL_ENTRY_ROUTE}/amend`;
/** Where "Ghi đảo" had a page until v0.4.0: a link kept from then opens the entry. */
export const JOURNAL_ENTRY_REVERSE_ROUTE = `${JOURNAL_ENTRY_ROUTE}/reverse`;
/** The entry in the MISA version of the books (UC 4.18, 4.20), and the form that edits it there. */
export const MISA_ENTRY_ROUTE = `${JOURNAL_ENTRY_ROUTE}/misa`;
export const MISA_ENTRY_EDIT_ROUTE = `${MISA_ENTRY_ROUTE}/edit`;
export const PAYROLL_IMPORT_ROUTE = `${PAYROLL_IMPORTS_PATH}/:importId`;
export const ENTRY_IMPORT_ROUTE = `${ENTRY_IMPORTS_PATH}/:importId`;
/** "Màn hình kiểm": a file of entries nothing has been made of yet (UC 4.17 bước 3). */
export const ENTRY_IMPORT_CHECK_ROUTE = `${ENTRY_IMPORTS_PATH}/checks/:checkId`;

/** A value left out, or empty, is not written. */
const withQuery = (path: string, query: Record<string, string | undefined>): string => {
  const given = Object.entries(query).filter((entry): entry is [string, string] =>
    Boolean(entry[1]),
  );
  return given.length === 0 ? path : `${path}?${new URLSearchParams(given).toString()}`;
};

/** The tab "Bút toán nháp và đã hủy" with the status "Nháp" chosen (UC 4.7 bước 12). */
export const DRAFT_ENTRIES_ONLY_PATH = withQuery(JOURNAL_DRAFTS_PATH, {
  status: EJournalEntryStatus.Draft,
});

/** "Sổ Nhật ký chung" with "Version MISA" chosen (UC 4.18 bước 1). */
export const MISA_JOURNAL_PATH = withQuery(JOURNAL_PATH, { version: EBooksVersion.Misa });

/** The page of one entry, whatever its status. `lineId`: the line to bring out. */
export const journalEntryPath = (id: string, lineId?: string): string =>
  withQuery(`${APP_PATHS.journalEntries}/${encodeURIComponent(id)}`, { line: lineId });

/**
 * What a page opened by a trace carries in `location.state` (FIN-13 chốt 1.1): the books, the
 * balances and the page of an entry read it to offer "Quay lại".
 */
export const TRACE_STATE = { trace: true } as const;

/** The page was opened by a trace: it offers "Quay lại". */
export const isTraced = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && 'trace' in state && state.trace === true;

/** What a row of the tab "Bút toán nháp và đã hủy" carries in `location.state`: the tab it is on. */
export interface IDraftListState {
  draftList: string;
}

/** The tab an entry was opened from, for the next page about it: its form, or itself once saved. */
export const keepDraftList = (state: unknown): IDraftListState | null =>
  typeof state === 'object' &&
  state !== null &&
  'draftList' in state &&
  typeof state.draftList === 'string'
    ? { draftList: state.draftList }
    : null;

/**
 * Where a deleted draft leads (UC 4.2, xóa nháp bước 3): the tab it was opened from with its
 * filters, or the tab as it first opens.
 */
export const readDraftList = (state: unknown): string =>
  keepDraftList(state)?.draftList ?? JOURNAL_DRAFTS_PATH;

/** The form of a draft. */
export const journalEntryEditPath = (id: string): string => `${journalEntryPath(id)}/edit`;

/** The form that amends a posted entry. */
export const journalEntryAmendPath = (id: string): string => `${journalEntryPath(id)}/amend`;

/** The page of an entry in the MISA version of the books. `lineId`: the line to bring out there. */
export const misaEntryPath = (id: string, lineId?: string): string =>
  withQuery(`${journalEntryPath(id)}/misa`, { line: lineId });

/** The form that edits an entry in the MISA version. */
export const misaEntryEditPath = (id: string): string => `${misaEntryPath(id)}/edit`;

/** What a row of the journal in the MISA version carries in `location.state`: the list it is on. */
export interface IMisaListState {
  misaList: string;
}

/** The list an entry was opened from, for the next page about it or about an entry tied to it. */
export const keepMisaList = (state: unknown): IMisaListState | null =>
  typeof state === 'object' &&
  state !== null &&
  'misaList' in state &&
  typeof state.misaList === 'string'
    ? { misaList: state.misaList }
    : null;

/**
 * Where an entry that left the MISA version leads back to (UC 4.18 2a, UC 4.20 bước 4): the list it
 * was opened from, with its period and filters, or the one of the current period.
 */
export const readMisaList = (state: unknown): string =>
  keepMisaList(state)?.misaList ?? MISA_JOURNAL_PATH;

/** The form filled from another entry: "Nhân bản", "Lập lại bút toán đúng". */
export const copyJournalEntryPath = (copyFrom: string, copyKind: EJournalEntryCopyKind): string =>
  withQuery(NEW_JOURNAL_ENTRY_PATH, { copyFrom, copyKind });

/**
 * The version of the books an address or a request asks for. It names the MISA version only: the
 * original is what a book opens on, and what the server answers.
 */
export const toVersionAsk = (version: EBooksVersion | undefined): ILedgerVersionAsk =>
  version === EBooksVersion.Misa ? { version } : {};

const withBooksQuery = (
  path: string,
  { version, ...query }: ILedgerVersionAsk & Record<string, string | undefined>,
): string => withQuery(path, { ...query, ...toVersionAsk(version) });

/** Days are `YYYY-MM-DD`. Without them the page opens on the current period. */
export interface ILedgerPathQuery extends ILedgerVersionAsk {
  /** The id of the account. */
  account: string;
  from?: string;
  to?: string;
  q?: string;
}

/** "Sổ cái" of one account. */
export const generalLedgerPath = (query: ILedgerPathQuery): string =>
  withBooksQuery(GENERAL_LEDGER_PATH, { ...query });

export interface ISubLedgerPathQuery extends ILedgerPathQuery {
  /** The id of the partner. */
  partner?: string;
  /** The id of the employee. */
  employee?: string;
  /** The id of the cash source. */
  cashSource?: string;
  /** The id of the line to bring out. */
  line?: string;
}

/** "Sổ chi tiết" of one account, of one partner, one employee or one cash source when given. */
export const subLedgerPath = (query: ISubLedgerPathQuery): string =>
  withBooksQuery(SUB_LEDGER_PATH, { ...query });

export interface IPartyBalancesPathQuery extends ILedgerVersionAsk {
  /** The id of the account. */
  account: string;
  /** Ids of periods. */
  fromPeriod?: string;
  toPeriod?: string;
}

/** "Số dư theo đối tượng" of one account. */
export const partyBalancesPath = (query: IPartyBalancesPathQuery): string =>
  withBooksQuery(PARTY_BALANCES_PATH, { ...query });

/** "Đối soát số dư", open on one run. */
export const reconciliationRunPath = (runId: string): string =>
  withQuery(RECONCILIATION_PATH, { run: runId });

/** "Đối soát số dư", on its "Dòng chưa xử lý" tab. */
export const OPEN_DISCREPANCIES_PATH = withQuery(RECONCILIATION_PATH, { tab: 'open' });

/** The page of one payroll import. */
export const payrollImportPath = (id: string): string =>
  `${PAYROLL_IMPORTS_PATH}/${encodeURIComponent(id)}`;

/** The page of one import of catch-up entries. */
export const entryImportPath = (id: string): string =>
  `${ENTRY_IMPORTS_PATH}/${encodeURIComponent(id)}`;

/** The check of a file of catch-up entries. */
export const entryImportCheckPath = (checkId: string): string =>
  `${ENTRY_IMPORTS_PATH}/checks/${encodeURIComponent(checkId)}`;

export interface ICashFlowPathQuery {
  /** The id of the period. Without it the page opens on the earliest open period. */
  period?: string;
  /** The id of an indicator, or `UNCLASSIFIED`, `EXCLUDED` (`CASH_FLOW_INDICATOR_FILTERS`). */
  indicator?: string;
}

/**
 * "Dòng tiền" of one period: the way in from the lock box of FIN-02 and from the line "Chưa phân
 * loại" of B03 (chốt 6b A1).
 */
export const cashFlowPath = (query: ICashFlowPathQuery = {}): string =>
  withQuery(CASH_FLOW_PATH, { ...query });
