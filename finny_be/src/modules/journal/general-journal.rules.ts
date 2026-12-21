import { IGeneralJournalQuery } from '@finny/shared';
import { firstOfMonth } from '../../common/rules/calendar';
import { joinAccountCodes } from './journal-pairs.rules';

/** The days of the journal asked for, both included, `YYYY-MM-DD`. */
export interface IDayRange {
  from: string;
  to: string;
}

/** What the query says about the days to show. */
export type TRangeAsk =
  | { kind: 'period'; periodId: string }
  | { kind: 'days'; range: IDayRange }
  /** Neither: the period today falls in (catalogue 4.1). */
  | { kind: 'current' }
  | { kind: 'invalid'; reason: string };

/** A period, or a range of days with both ends in order, or nothing; never two of them. */
export const readRangeAsk = ({
  periodId,
  from,
  to,
}: Pick<IGeneralJournalQuery, 'periodId' | 'from' | 'to'>): TRangeAsk => {
  const hasDays = from !== undefined || to !== undefined;
  if (periodId !== undefined) {
    return hasDays
      ? { kind: 'invalid', reason: 'periodId, from, to: a period or a range of days, not both' }
      : { kind: 'period', periodId };
  }
  if (!hasDays) {
    return { kind: 'current' };
  }
  if (from === undefined || to === undefined) {
    return { kind: 'invalid', reason: 'from, to: a range of days needs both ends' };
  }
  return from <= to
    ? { kind: 'days', range: { from, to } }
    : { kind: 'invalid', reason: 'from, to: the first day comes before the last one' };
};

/** The month `day` falls in, for a company that has no period yet. */
export const monthOf = (day: string): IDayRange => {
  const year = Number(day.slice(0, 4));
  const month = Number(day.slice(5, 7));
  // Day 0 of the next month is the last day of this one.
  const last = new Date(Date.UTC(year, month, 0)).toISOString().slice(0, 10);
  return { from: firstOfMonth(day), to: last };
};

/**
 * The contra accounts of a row that adds up payroll lines: those of every line it stands for, each
 * once and in order, as `maskPayrollLines` writes them.
 */
export const mergeContraAccountTexts = (texts: readonly string[]): string =>
  joinAccountCodes(texts.flatMap((text) => (text === '' ? [] : text.split(', '))));
