import { ECashFlowIndicatorSource } from '@finny/shared';
import { parseAsBoolean, parseAsInteger, parseAsString, parseAsStringLiteral } from 'nuqs';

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
  /** The id of the period. Without it: the earliest open period (UC 4.14 bước 1). */
  period: parseAsString,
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
 * The period on screen: the one the address names, else the earliest open one, else the newest.
 * The periods come newest first. `null` while the company has no period at all.
 */
export const resolveCashFlowPeriod = (
  periods: readonly IAccountingOverviewPeriod[],
  asked: string | null,
): TCashFlowPeriod | null => {
  const named = periods.find((period) => period.id === asked);
  if (named) return named;
  const earliestOpen = periods.findLast((period) => !period.isLocked);
  if (earliestOpen) return earliestOpen;
  return periods.at(0) ?? null;
};

/** What route 6.1 is asked with. A filter left empty is not sent. */
export const toCashFlowLineQuery = (
  periodId: string,
  { indicator, source, cashSource, internal, page }: TCashFlowParams,
): ICashFlowLineListQuery => ({
  periodId,
  page,
  indicator: indicator ?? undefined,
  source: source ?? undefined,
  cashSourceId: cashSource ?? undefined,
  internal: internal || undefined,
});

/** Whether a filter other than the period keeps lines out: "nothing matches" rather than "none". */
export const hasLineFilter = ({
  indicator,
  source,
  cashSource,
  internal,
}: TCashFlowParams): boolean =>
  internal || [indicator, source, cashSource].some((value) => value !== null);
