import { parseAsBoolean, parseAsString } from 'nuqs';

import type { IAccountingOverviewPeriod } from '@finny/shared';

// `fromPeriod`, `toPeriod` and `account` are what the links of the other screens write: see
// `partyBalancesPath` of `@/features/journal`. `zero` only lives on its page.

/** URL state of "Bảng cân đối số phát sinh". */
export const trialBalanceSearchParams = {
  fromPeriod: parseAsString,
  toPeriod: parseAsString,
  /** "Hiện tài khoản không có số" (UC 4.8, 2a). */
  zero: parseAsBoolean.withDefault(false),
};

/** URL state of "Số dư theo đối tượng". */
export const partyBalancesSearchParams = {
  /** The id of the account. */
  account: parseAsString,
  fromPeriod: parseAsString,
  toPeriod: parseAsString,
};

/** The two ends of the periods on screen, the earlier one first. */
export interface IPeriodRange {
  from: IAccountingOverviewPeriod;
  to: IAccountingOverviewPeriod;
}

/**
 * The periods the address asks for. An end it leaves out, or names with an id the company does not
 * have, takes the other end; with neither, both are the current period. Ends given the wrong way
 * round are swapped, so the range sent is never empty. `null` for a company without any period.
 */
export const resolvePeriodRange = (
  periods: readonly IAccountingOverviewPeriod[],
  currentPeriodId: string | null,
  asked: { fromPeriod: string | null; toPeriod: string | null },
): IPeriodRange | null => {
  const find = (id: string | null): IAccountingOverviewPeriod | undefined =>
    periods.find((period) => period.id === id);
  const current = find(currentPeriodId) ?? periods[0];
  const from = find(asked.fromPeriod) ?? find(asked.toPeriod) ?? current;
  const to = find(asked.toPeriod) ?? from;
  if (!from || !to) return null;
  return from.startDate <= to.startDate ? { from, to } : { from: to, to: from };
};

/**
 * What the address takes when one end of the range is chosen: the other end follows when it would
 * fall on the wrong side, so "Từ kỳ" never ends up after "Đến kỳ".
 */
export const movePeriodRange = (
  range: IPeriodRange,
  end: keyof IPeriodRange,
  chosen: IAccountingOverviewPeriod,
): { fromPeriod: string; toPeriod: string } => {
  const next = { ...range, [end]: chosen };
  const isOrdered = next.from.startDate <= next.to.startDate;
  return {
    fromPeriod: isOrdered ? next.from.id : chosen.id,
    toPeriod: isOrdered ? next.to.id : chosen.id,
  };
};
