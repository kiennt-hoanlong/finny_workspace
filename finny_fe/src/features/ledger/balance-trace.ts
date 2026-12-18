import { formatMonth, PARTY_BALANCES_PATH, TRIAL_BALANCE_PATH } from '@/features/journal';

import type { IBalanceFigures, ILedgerDayRange, ILedgerRange } from '@finny/shared';

import type { IPeriodRange } from './search-params';

/** The six figures of a row, in the order the two balance tables draw them. */
export const BALANCE_COLUMNS = [
  'openingDebit',
  'openingCredit',
  'periodDebit',
  'periodCredit',
  'closingDebit',
  'closingCredit',
] as const satisfies readonly (keyof IBalanceFigures)[];

export type TBalanceColumn = (typeof BALANCE_COLUMNS)[number];

const OPENING_COLUMNS: ReadonlySet<TBalanceColumn> = new Set(['openingDebit', 'openingCredit']);

/**
 * The days of the ledger a figure leads to (UC 4.9 bước 1): the periods of the table, or for an
 * opening balance the days before them, whose closing balance it is (1b). `null`: an opening
 * balance of the first period on Finny, which no line makes up (1a).
 */
export const getTraceDays = (
  range: ILedgerRange,
  column: TBalanceColumn,
): ILedgerDayRange | null =>
  OPENING_COLUMNS.has(column) ? range.previousRange : { from: range.from, to: range.to };

/** What a traced page reads in `location.state` to offer "Quay lại". */
export const TRACE_STATE = { trace: true } as const;

/** The page was opened by a trace (FIN-13 chốt 1.1): it offers "Quay lại". */
export const isTraced = (state: unknown): boolean =>
  typeof state === 'object' && state !== null && 'trace' in state && state.trace === true;

/** The months two days fall in: "01/2027", or "01/2027 – 03/2027" when they differ. */
export const formatMonthRange = (fromDay: string, toDay: string): string => {
  const from = formatMonth(fromDay);
  const to = formatMonth(toDay);
  return from === to ? from : `${from} – ${to}`;
};

const withPeriods = (path: string, { from, to }: IPeriodRange): string =>
  `${path}?${new URLSearchParams({ fromPeriod: from.id, toPeriod: to.id }).toString()}`;

/** The two tabs of "Số dư", each opening on the periods of the other. */
export const getBalanceTabPaths = (range: IPeriodRange | null) => ({
  trialBalance: range ? withPeriods(TRIAL_BALANCE_PATH, range) : TRIAL_BALANCE_PATH,
  partyBalances: range ? withPeriods(PARTY_BALANCES_PATH, range) : PARTY_BALANCES_PATH,
});
