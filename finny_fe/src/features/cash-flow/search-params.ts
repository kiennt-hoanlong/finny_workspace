import { ECashFlowIndicatorSource } from '@finny/shared';
import {
  parseAsArrayOf,
  parseAsBoolean,
  parseAsInteger,
  parseAsString,
  parseAsStringLiteral,
} from 'nuqs';

import type {
  IAccountingOverviewPeriod,
  ICashFlowLineListQuery,
  TCashFlowPeriod,
} from '@finny/shared';
import type { inferParserType } from 'nuqs';

/**
 * URL state of "Dòng tiền" (UC 4.14). `period` and `indicator` are what `cashFlowPath` of the
 * journal feature links with, from the lock box of FIN-02 and the line "Chưa phân loại" of B03.
 */
export const cashFlowSearchParams = {
  /** The ids of the periods, `a,b`. Without any: the earliest open period (UC 4.14 bước 1). */
  period: parseAsArrayOf(parseAsString).withDefault([]),
  /** An indicator id, or `UNCLASSIFIED`, `EXCLUDED`. */
  indicator: parseAsString,
  source: parseAsStringLiteral(Object.values(ECashFlowIndicatorSource)),
  /** The id of the fund source. */
  cashSource: parseAsString,
  internal: parseAsBoolean.withDefault(false),
  page: parseAsInteger.withDefault(1),
};

export type TCashFlowParams = inferParserType<typeof cashFlowSearchParams>;

/**
 * The periods on screen, oldest first: those the address names, else the earliest open one, else the
 * newest. The periods of the company come newest first; none is on screen while it has none.
 */
export const resolveCashFlowPeriods = (
  periods: readonly IAccountingOverviewPeriod[],
  asked: readonly string[],
): TCashFlowPeriod[] => {
  const named = periods.filter(({ id }) => asked.includes(id));
  if (named.length > 0) return named.toReversed();
  const earliestOpen = periods.findLast(({ isLocked }) => !isLocked);
  return earliestOpen ? [earliestOpen] : periods.slice(0, 1);
};

/** What route 6.1 is asked with. A filter left empty is not sent. */
export const toCashFlowLineQuery = (
  periods: readonly Pick<TCashFlowPeriod, 'id'>[],
  { indicator, source, cashSource, internal, page }: TCashFlowParams,
): ICashFlowLineListQuery => ({
  periodId: periods.map(({ id }) => id),
  page,
  indicator: indicator ?? undefined,
  source: source ?? undefined,
  cashSourceId: cashSource ?? undefined,
  internal: internal || undefined,
});

/** Whether a filter other than the periods keeps lines out: "nothing matches", not "none". */
export const hasLineFilter = ({
  indicator,
  source,
  cashSource,
  internal,
}: TCashFlowParams): boolean =>
  internal || [indicator, source, cashSource].some((value) => value !== null);
