import { calendarDateOf } from '../../common/rules/calendar';

export interface IRetentionCutoffs {
  /** QT-49a a: login attempts recorded before this go. */
  loginAttemptsBefore: Date;
  /** QT-49a b: sessions that ended before this go. */
  sessionsEndedBefore: Date;
  /**
   * QT-49, QT-21b: a day before this one is past the end of its year plus 10 years. A line, a
   * decided request or a resignation dated before it goes, or is erased.
   */
  tenYearsBefore: string;
}

const yearsBefore = (moment: Date, years: number): Date => {
  const shifted = new Date(moment);
  shifted.setUTCFullYear(shifted.getUTCFullYear() - years);
  return shifted;
};

/** What the 02:00 job removes, at that moment (the year read in Viet Nam). */
export const computeRetentionCutoffs = (now: Date): IRetentionCutoffs => ({
  loginAttemptsBefore: yearsBefore(now, 2),
  sessionsEndedBefore: yearsBefore(now, 1),
  tenYearsBefore: `${Number(calendarDateOf(now).slice(0, 4)) - 10}-01-01`,
});
