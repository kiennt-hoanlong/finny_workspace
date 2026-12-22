import {
  EApiErrorCode,
  FIRST_FISCAL_YEAR_MAX_MONTHS,
  FIRST_FISCAL_YEAR_MIN_DAYS,
  FISCAL_YEAR_MONTHS,
  IFiscalYearDefaults,
} from '@finny/shared';
import {
  addDays,
  addMonths,
  daysBetween,
  firstOfMonth,
  lastOfMonth,
} from '../../common/rules/calendar';

/** A fiscal year as the rules see it: dates are calendar days, `yyyy-mm-dd`. */
export interface IYearSpan {
  year: number;
  startDate: string;
  endDate: string;
}

/** A rule of UC 4.3 the year breaks, and what its message quotes. */
export interface IYearViolation {
  code: EApiErrorCode;
  mentions: string[];
}

export interface IPeriodDraft {
  number: number;
  startDate: string;
  endDate: string;
  isPreLocked: boolean;
}

const QUARTER_MONTHS = 3;

const yearOf = (date: string): number => Number(date.slice(0, 4));
const monthOf = (date: string): number => Number(date.slice(5, 7));

const violation = (code: EApiErrorCode, mentions: (string | number)[] = []): IYearViolation => ({
  code,
  mentions: mentions.map(String),
});

/** The last day of a year that starts on `startDate` and runs `months` months. */
const endAfterMonths = (startDate: string, months: number): string =>
  addDays(addMonths(startDate, months), -1);

/** 01/01, 01/04, 01/07 or 01/10 (QT-13 c). */
const isQuarterStart = (date: string): boolean =>
  date === firstOfMonth(date) && monthOf(date) % QUARTER_MONTHS === 1;

const isQuarterEnd = (date: string): boolean =>
  date === lastOfMonth(date) && monthOf(date) % QUARTER_MONTHS === 0;

const quarterEndOnOrAfter = (date: string): string => {
  const monthsLeft = (QUARTER_MONTHS - (monthOf(date) % QUARTER_MONTHS)) % QUARTER_MONTHS;
  return lastOfMonth(addMonths(firstOfMonth(date), monthsLeft));
};

const isTwelveMonths = ({ startDate, endDate }: IYearSpan): boolean =>
  endDate === endAfterMonths(startDate, FISCAL_YEAR_MONTHS);

/** Both ends counted: 03/10 to 31/12 is 90 days. */
const lengthInDays = (startDate: string, endDate: string): number =>
  daysBetween(startDate, endDate) + 1;

const byStartDate = (a: IYearSpan, b: IYearSpan): number => a.startDate.localeCompare(b.startDate);

/** Bước 3 and 3a: what the form "Mở năm tài chính" opens with. */
export const composeYearDefaults = (
  years: readonly IYearSpan[],
  today: string,
): Pick<IFiscalYearDefaults, 'isFirstYear' | 'year' | 'startDate' | 'endDate'> => {
  const last = [...years].sort(byStartDate).at(-1);
  if (!last) {
    const year = yearOf(today);
    return { isFirstYear: true, year, startDate: `${year}-01-01`, endDate: `${year}-12-31` };
  }
  const startDate = addDays(last.endDate, 1);
  const endDate = endAfterMonths(startDate, FISCAL_YEAR_MONTHS);
  return { isFirstYear: false, year: yearOf(endDate), startDate, endDate };
};

/**
 * The end date 5d sends a short first year to: the end of its quarter when that makes 90 days,
 * else a year later, the short year being added to the next one (QT-13 d).
 */
const suggestEndOfShortYear = ({ startDate, endDate }: IYearSpan): string => {
  const quarterEnd = quarterEndOnOrAfter(endDate);
  return lengthInDays(startDate, quarterEnd) >= FIRST_FISCAL_YEAR_MIN_DAYS
    ? quarterEnd
    : endAfterMonths(addDays(quarterEnd, 1), FISCAL_YEAR_MONTHS);
};

/** 5d: the three refusals of a first year, each with its own message. */
const findFirstYearViolation = (span: IYearSpan): IYearViolation | null => {
  const longestEnd = endAfterMonths(span.startDate, FIRST_FISCAL_YEAR_MAX_MONTHS);
  if (span.endDate > longestEnd) {
    return violation(EApiErrorCode.FirstFiscalYearTooLong);
  }
  if (lengthInDays(span.startDate, span.endDate) < FIRST_FISCAL_YEAR_MIN_DAYS) {
    return violation(EApiErrorCode.FirstFiscalYearTooShort, [suggestEndOfShortYear(span)]);
  }
  if (!isQuarterEnd(span.endDate)) {
    const quarterEnd = quarterEndOnOrAfter(span.endDate);
    const suggested =
      quarterEnd > longestEnd ? lastOfMonth(addMonths(quarterEnd, -QUARTER_MONTHS)) : quarterEnd;
    return violation(EApiErrorCode.FirstFiscalYearEndNotQuarter, [suggested]);
  }
  return null;
};

/** 5f, then 5e and 5c for a later year, or 5d for the first. */
const findSpanViolation = (span: IYearSpan, isFirstYear: boolean): IYearViolation | null => {
  if (span.year !== yearOf(span.endDate)) {
    return violation(EApiErrorCode.FiscalYearEndMismatch, [span.year, span.endDate]);
  }
  if (isFirstYear) {
    return findFirstYearViolation(span);
  }
  if (!isQuarterStart(span.startDate)) {
    return violation(EApiErrorCode.FiscalYearStartNotQuarter);
  }
  return isTwelveMonths(span)
    ? null
    : violation(EApiErrorCode.FiscalYearNotTwelveMonths, [
        endAfterMonths(span.startDate, FISCAL_YEAR_MONTHS),
      ]);
};

/** Told before any other rule (issue #10). */
const findEndBeforeStart = ({ startDate, endDate }: IYearSpan): IYearViolation | null =>
  endDate > startDate ? null : violation(EApiErrorCode.FiscalYearEndNotAfterStart);

/** 5a, then the two messages of 5b; `years` are the company's, oldest first. */
const findPlaceViolation = (
  candidate: IYearSpan,
  years: readonly IYearSpan[],
  companyName: string,
): IYearViolation | null => {
  const [first, last] = [years.at(0), years.at(-1)];
  if (years.some(({ year }) => year === candidate.year)) {
    return violation(EApiErrorCode.FiscalYearTaken, [companyName, candidate.year]);
  }
  if (first && candidate.year < first.year) {
    return violation(EApiErrorCode.FiscalYearBeforeFirst, [
      companyName,
      first.year,
      candidate.year,
    ]);
  }
  if (last && candidate.startDate !== addDays(last.endDate, 1)) {
    return violation(EApiErrorCode.FiscalYearStartNotContiguous, [
      addDays(last.endDate, 1),
      last.year,
    ]);
  }
  return null;
};

/**
 * Bước 5 of UC 4.3, in the order of its flow chart: 5a, 5b, 5f, then 5e and 5c or 5d. `others`
 * are the years the company has.
 */
export const findOpeningViolation = (
  candidate: IYearSpan,
  others: readonly IYearSpan[],
  companyName: string,
): IYearViolation | null =>
  findEndBeforeStart(candidate) ??
  findPlaceViolation(candidate, [...others].sort(byStartDate), companyName) ??
  findSpanViolation(candidate, others.length === 0);

/** The years right before and right after the one being changed; `null` for none. */
export interface IYearNeighbours {
  previous: IYearSpan | null;
  next: IYearSpan | null;
}

/** 1b, 1a, and 5a against the two years the changed one stands between. */
const findNeighbourViolation = (
  candidate: IYearSpan,
  { previous, next }: IYearNeighbours,
  companyName: string,
): IYearViolation | null => {
  if (previous && candidate.startDate !== addDays(previous.endDate, 1)) {
    return violation(EApiErrorCode.FiscalYearGapWithPrevious, [candidate.year, previous.year]);
  }
  if (next && addDays(candidate.endDate, 1) !== next.startDate) {
    return violation(EApiErrorCode.FiscalYearGapWithNext, [candidate.year, next.year]);
  }
  if (previous?.year === candidate.year || next?.year === candidate.year) {
    return violation(EApiErrorCode.FiscalYearTaken, [companyName, candidate.year]);
  }
  return null;
};

/**
 * Luồng sửa 1: 1b and 1a first, as its flow chart has them, then the checks of the opening again.
 * A year with none before it is the company's first.
 */
export const findEditViolation = (
  candidate: IYearSpan,
  neighbours: IYearNeighbours,
  companyName: string,
): IYearViolation | null =>
  findEndBeforeStart(candidate) ??
  findNeighbourViolation(candidate, neighbours, companyName) ??
  findSpanViolation(candidate, neighbours.previous === null);

/**
 * 5d, 5e1: a valid first year asks before it is saved unless it is twelve months from the first
 * day of a quarter.
 */
export const needsFirstYearConfirmation = (span: IYearSpan): boolean =>
  !(isTwelveMonths(span) && isQuarterStart(span.startDate));

/**
 * QT-14: one period a calendar month of the year, numbered from 1; a year that starts inside a
 * month has a first period to the end of that month. Those before `firstPeriodStart` are locked
 * from the start (QT-14.1 c).
 */
export const composePeriods = (
  { startDate, endDate }: IYearSpan,
  firstPeriodStart: string | null,
): IPeriodDraft[] => {
  const periods: IPeriodDraft[] = [];
  for (let start = startDate; start <= endDate; start = addDays(lastOfMonth(start), 1)) {
    const end = lastOfMonth(start);
    periods.push({
      number: periods.length + 1,
      startDate: start,
      endDate: end > endDate ? endDate : end,
      isPreLocked: firstPeriodStart !== null && start < firstPeriodStart,
    });
  }
  return periods;
};

/** "Kỳ đầu tiên dùng Finny" is the first day of a period of the year. */
export const isPeriodStart = (span: IYearSpan, date: string): boolean =>
  composePeriods(span, null).some((period) => period.startDate === date);

export interface IFirstPeriodChoice {
  span: IYearSpan;
  /** "Kỳ đầu tiên dùng Finny" as saved; `null` while the year is being opened. */
  current: string | null;
  isSpanChanged: boolean;
  chosen: string;
  isChiefAccountant: boolean;
}

/**
 * QT-14.1 a: only the chief accountant chooses the first period. Anyone else keeps the one
 * saved, or takes the first of the year when the year is opened or its dates change (Bảng 4.3
 * row 11).
 */
export const findFirstPeriodRefusal = ({
  span,
  current,
  isSpanChanged,
  chosen,
  isChiefAccountant,
}: IFirstPeriodChoice): IYearViolation | null => {
  if (chosen === current && !isSpanChanged) {
    return null;
  }
  // With the dates as saved, any other period is a choice; new dates put it back to the first.
  if (!isChiefAccountant && (!isSpanChanged || chosen !== span.startDate)) {
    return violation(EApiErrorCode.FirstPeriodChiefAccountantOnly);
  }
  return isPeriodStart(span, chosen) ? null : violation(EApiErrorCode.FirstPeriodOutsideYear);
};

/** 3a (QT-87 b): after the year ends and not after today, the day it is in Viet Nam. */
export const isIssueDateValid = (issuedOn: string, yearEndDate: string, today: string): boolean =>
  issuedOn > yearEndDate && issuedOn <= today;

/** "Ngày phát hành báo cáo tài chính năm" and the file filed with it (Bảng 4.3 rows 10, 12). */
export interface IStatements {
  fsIssuedOn: string | null;
  fsFileId: string | null;
}

export interface IStatementsChange {
  /** What the request sends; a field left out is left as saved. */
  asked: Partial<IStatements>;
  saved: IStatements;
  /** The end of the year as the request leaves it. */
  endDate: string;
  today: string;
}

/**
 * Luồng sửa 3, in the order of its flow chart: 3b, then 3a. A filled date may change and the file
 * it holds may be replaced, but only through a request the CEO confirms (3c,
 * `isStatementsChangeAwaitingCeo`); taking the file off is refused as a locked field (QT-93 h).
 */
export const findStatementsRefusal = ({
  asked,
  saved,
  endDate,
  today,
}: IStatementsChange): IYearViolation | null => {
  if (saved.fsIssuedOn === null) {
    return asked.fsIssuedOn == null || isIssueDateValid(asked.fsIssuedOn, endDate, today)
      ? null
      : violation(EApiErrorCode.FsIssuedOnInvalid);
  }
  if (asked.fsIssuedOn === null) {
    return violation(EApiErrorCode.FsIssuedOnCannotClear);
  }
  if (saved.fsFileId !== null && asked.fsFileId === null) {
    return violation(EApiErrorCode.FiscalYearFieldLocked);
  }
  const issuedOn = asked.fsIssuedOn ?? saved.fsIssuedOn;
  return isIssueDateValid(issuedOn, endDate, issuedOn === saved.fsIssuedOn ? issuedOn : today)
    ? null
    : violation(EApiErrorCode.FsIssuedOnInvalid);
};

/**
 * 3c, QT-87 c: a filled date changed, the file it holds replaced, or a first file sent together
 * with a new date, waits for the CEO. A first file alone saves at once (3f, issue #13).
 */
export const isStatementsChangeAwaitingCeo = ({
  asked,
  saved,
}: Pick<IStatementsChange, 'asked' | 'saved'>): boolean => {
  if (saved.fsIssuedOn === null) {
    return false;
  }
  const isDateChanged = asked.fsIssuedOn != null && asked.fsIssuedOn !== saved.fsIssuedOn;
  const isFileReplaced =
    saved.fsFileId !== null && asked.fsFileId != null && asked.fsFileId !== saved.fsFileId;
  return isDateChanged || isFileReplaced;
};
