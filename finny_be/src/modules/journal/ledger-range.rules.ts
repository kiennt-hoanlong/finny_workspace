import { ILedgerDayRange, ILedgerPeriodRange, ILedgerRange } from '@finny/shared';
import { addDays } from '../../common/rules/calendar';

/** A period entries are posted to, by its days. */
export interface ILedgerPeriod {
  id: string;
  startDate: string;
  endDate: string;
}

/** What a query says about its days: two days, or two periods. */
export type TLedgerRangeAsk = Partial<ILedgerDayRange & ILedgerPeriodRange>;

export type TLedgerDaysChoice =
  { kind: 'days'; days: ILedgerDayRange } | { kind: 'invalid'; reason: string };

const invalid = (reason: string): TLedgerDaysChoice => ({ kind: 'invalid', reason });

const inOrder = (from: string, to: string, names: string): TLedgerDaysChoice =>
  from <= to
    ? { kind: 'days', days: { from, to } }
    : invalid(`${names}: the first one comes before the last one`);

/**
 * The days a query covers. Two days, or two periods of the company: from the first day of one to
 * the last day of the other. Never both, never half of one.
 */
export const chooseLedgerDays = (
  { from, to, fromPeriodId, toPeriodId }: TLedgerRangeAsk,
  periods: readonly ILedgerPeriod[],
): TLedgerDaysChoice => {
  const hasDays = from !== undefined || to !== undefined;
  const hasPeriods = fromPeriodId !== undefined || toPeriodId !== undefined;
  if (hasDays === hasPeriods) {
    return invalid('from, to, fromPeriodId, toPeriodId: two days or two periods');
  }
  if (hasDays) {
    return from === undefined || to === undefined
      ? invalid('from, to: a range of days needs both ends')
      : inOrder(from, to, 'from, to');
  }
  if (fromPeriodId === undefined || toPeriodId === undefined) {
    return invalid('fromPeriodId, toPeriodId: a range of periods needs both ends');
  }
  const first = periods.find(({ id }) => id === fromPeriodId);
  const last = periods.find(({ id }) => id === toPeriodId);
  return first === undefined || last === undefined
    ? invalid('fromPeriodId, toPeriodId: no such period at the working company')
    : inOrder(first.startDate, last.endDate, 'fromPeriodId, toPeriodId');
};

/** Whether each of the days lies in one of `periods`: those of the company, by date. */
export const liesInPeriods = (
  { from, to }: ILedgerDayRange,
  periods: readonly ILedgerPeriod[],
): boolean => {
  const firstOutside = periods.reduce(
    (day, { startDate, endDate }) =>
      startDate <= day && day <= endDate ? addDays(endDate, 1) : day,
    from,
  );
  return firstOutside > to;
};

/**
 * The days with what lies before them (UC 4.9, 1b). `periods`: every period of the company, by
 * date. The days that bring the opening balance are those of the last period begun before `from`,
 * up to the day before it: a whole period when `from` starts one, else the part of its own.
 */
export const composeLedgerRange = (
  { from, to }: ILedgerDayRange,
  periods: readonly ILedgerPeriod[],
): ILedgerRange => {
  const previous = periods.findLast(({ startDate }) => startDate < from);
  return {
    from,
    to,
    startsPeriod: periods.some(({ startDate }) => startDate === from),
    endsPeriod: periods.some(({ endDate }) => endDate === to),
    isFirstPeriod: previous === undefined,
    previousRange:
      previous === undefined ? null : { from: previous.startDate, to: addDays(from, -1) },
  };
};
