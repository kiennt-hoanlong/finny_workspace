import { CATCH_UP_LAST_DAY } from '@finny/shared';
import { addDays, daysBetween } from '../../common/rules/calendar';
import { composeLockDeadline, composeRelockDeadline } from './period-lock.rules';

/** Days are `yyyy-mm-dd` in Vietnam. */
export interface IPeriodOverdueFacts {
  periodEndDate: string;
  /** "Hạn khóa kỳ" of the company (QT-86 a). */
  deadlineDay: number;
  /** The day of the latest reopening while the period is open again (QT-86 d); `null` for none. */
  lastReopenedOn: string | null;
  /** The day the company was last made active again (QT-86 b); `null` for never. */
  reactivatedOn: string | null;
  today: string;
}

const later = (a: string, b: string | null): string => (b !== null && b > a ? b : a);

/**
 * QT-86 b: an open period past its deadline, and by how many days, counted from the day the company
 * was active again when that is later. A period of the catch-up months (FIN-21 QT-39.1) never is.
 */
export const composePeriodOverdue = (
  facts: IPeriodOverdueFacts,
): { deadline: string; overdueDays: number } | null => {
  if (facts.periodEndDate <= CATCH_UP_LAST_DAY) {
    return null;
  }
  const deadline =
    facts.lastReopenedOn === null
      ? composeLockDeadline(facts.periodEndDate, facts.deadlineDay)
      : composeRelockDeadline(facts.lastReopenedOn, facts.deadlineDay);
  const overdueDays = daysBetween(later(deadline, facts.reactivatedOn), facts.today);
  return overdueDays > 0 ? { deadline, overdueDays } : null;
};

/**
 * QT-87 e, 4.3 ngoại lệ 3d: the issue date of a year still empty more than `days` days after it
 * ended, counted again from the day the company was active again. A year of the catch-up months
 * is filled while catching up and never reminded.
 */
export const composeFsOverdue = (facts: {
  yearEndDate: string;
  days: number;
  reactivatedOn: string | null;
  today: string;
}): boolean =>
  facts.yearEndDate > CATCH_UP_LAST_DAY &&
  facts.today > later(addDays(facts.yearEndDate, facts.days), facts.reactivatedOn);
