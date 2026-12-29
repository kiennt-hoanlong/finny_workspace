import { createSerializer } from 'nuqs';

import { formatMonth, PARTY_BALANCES_PATH, TRIAL_BALANCE_PATH } from '@/features/journal';

import { balancesSearchParams } from './search-params';

import type { EBooksVersion, IBalanceFigures, ILedgerDayRange, ILedgerRange } from '@finny/shared';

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
 * opening balance the days before them, whose closing balance it is (1b). Not so for a partner
 * merged once those days were locked: their ledger keeps each partner apart (QT-37). `null`: an
 * opening balance of the first period on Finny, which no line makes up (1a).
 */
export const getTraceDays = (
  range: ILedgerRange,
  column: TBalanceColumn,
): ILedgerDayRange | null =>
  OPENING_COLUMNS.has(column) ? range.previousRange : { from: range.from, to: range.to };

/** The months two days fall in: "01/2027", or "01/2027 – 03/2027" when they differ. */
export const formatMonthRange = (fromDay: string, toDay: string): string => {
  const from = formatMonth(fromDay);
  const to = formatMonth(toDay);
  return from === to ? from : `${from} – ${to}`;
};

/** Adds the filters the two tabs share; the version a book opens with is left out. */
const withBalancesParams = createSerializer(balancesSearchParams);

/** The two tabs of "Số dư", each opening on the version and the periods of the other. */
export const getBalanceTabPaths = (range: IPeriodRange | null, version: EBooksVersion) => {
  const shared = { fromPeriod: range?.from.id, toPeriod: range?.to.id, version };
  return {
    trialBalance: withBalancesParams(TRIAL_BALANCE_PATH, shared),
    partyBalances: withBalancesParams(PARTY_BALANCES_PATH, shared),
  };
};
