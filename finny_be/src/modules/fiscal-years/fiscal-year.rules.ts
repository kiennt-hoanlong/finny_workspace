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

/** The fields of the form that make the span of a year, in the order of the form. */
const SPAN_FIELDS = ['year', 'startDate', 'endDate'] as const;
type TSpanField = (typeof SPAN_FIELDS)[number];

/** The rule a field of the span breaks: the first one it is checked for (UC 4.3 bước 5). */
export interface ISpanViolation extends IYearViolation {
  field: TSpanField;
}

/** A rule the value of one field of the form breaks. */
export interface IFieldViolation extends IYearViolation {
  field: TSpanField | 'firstPeriodStart' | 'fsIssuedOn';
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

/** 5d: a first year that ends on this day or later is fifteen months long, one too many. */
const fifteenMonthsEnd = (startDate: string): string =>
  endAfterMonths(startDate, FIRST_FISCAL_YEAR_MAX_MONTHS);

/** The quarter end 5d names, or the one before it when that would make fifteen months. */
const keepUnderFifteenMonths = (quarterEnd: string, startDate: string): string =>
  quarterEnd >= fifteenMonthsEnd(startDate)
    ? lastOfMonth(addMonths(quarterEnd, -QUARTER_MONTHS))
    : quarterEnd;

/** 5d: the three refusals of a first year, each with its own message. */
const findFirstYearViolation = ({ startDate, endDate }: IYearSpan): IYearViolation | null => {
  if (endDate >= fifteenMonthsEnd(startDate)) {
    return violation(EApiErrorCode.FirstFiscalYearTooLong);
  }
  if (lengthInDays(startDate, endDate) < FIRST_FISCAL_YEAR_MIN_DAYS) {
    // Added to the next year: twelve months after the quarter it starts in (QT-13 d).
    const suggested = endAfterMonths(
      addDays(quarterEndOnOrAfter(startDate), 1),
      FISCAL_YEAR_MONTHS,
    );
    return violation(EApiErrorCode.FirstFiscalYearTooShort, [
      keepUnderFifteenMonths(suggested, startDate),
    ]);
  }
  return isQuarterEnd(endDate)
    ? null
    : violation(EApiErrorCode.FirstFiscalYearEndNotQuarter, [
        keepUnderFifteenMonths(quarterEndOnOrAfter(endDate), startDate),
      ]);
};

/** 5f. */
const findYearMismatch = ({ year, endDate }: IYearSpan): IYearViolation | null =>
  year === yearOf(endDate) ? null : violation(EApiErrorCode.FiscalYearEndMismatch, [year, endDate]);

/** 5e: every year but the first. */
const findStartNotQuarter = ({ startDate }: IYearSpan): IYearViolation | null =>
  isQuarterStart(startDate) ? null : violation(EApiErrorCode.FiscalYearStartNotQuarter);

/** 5c: every year but the first. */
const findNotTwelveMonths = (span: IYearSpan): IYearViolation | null =>
  isTwelveMonths(span)
    ? null
    : violation(EApiErrorCode.FiscalYearNotTwelveMonths, [
        endAfterMonths(span.startDate, FISCAL_YEAR_MONTHS),
      ]);

/** 5j. */
const findEndBeforeStart = ({ startDate, endDate }: IYearSpan): IYearViolation | null =>
  endDate > startDate ? null : violation(EApiErrorCode.FiscalYearEndNotAfterStart);

/** What is wrong with a year among the others of the company, by the field it is told under. */
type TPlaceViolations = Partial<Record<TSpanField, IYearViolation | null>>;

/**
 * Bước 5: each field keeps the first rule it breaks, and every field that breaks one is told. The
 * year is checked for 5a then 5f, the start for 5b then 5e, the end for 5j then 5c or 5d.
 */
const composeSpanViolations = (
  span: IYearSpan,
  place: TPlaceViolations,
  isFirstYear: boolean,
): ISpanViolation[] => {
  const found: Record<TSpanField, IYearViolation | null> = {
    year: place.year ?? findYearMismatch(span),
    startDate: place.startDate ?? (isFirstYear ? null : findStartNotQuarter(span)),
    endDate:
      findEndBeforeStart(span) ??
      place.endDate ??
      (isFirstYear ? findFirstYearViolation(span) : findNotTwelveMonths(span)),
  };
  return SPAN_FIELDS.flatMap((field) => {
    const broken = found[field];
    return broken === null ? [] : [{ field, ...broken }];
  });
};

/** 5a and the two messages of 5b; `years` are the company's, oldest first. */
const findOpeningPlace = (
  candidate: IYearSpan,
  years: readonly IYearSpan[],
  companyName: string,
): TPlaceViolations => {
  const [first, last] = [years.at(0), years.at(-1)];
  // The other message of 5b, about the year: the start is not told the same rule again.
  if (first && candidate.year < first.year) {
    return {
      year: violation(EApiErrorCode.FiscalYearBeforeFirst, [
        companyName,
        first.year,
        candidate.year,
      ]),
    };
  }
  return {
    year: years.some(({ year }) => year === candidate.year)
      ? violation(EApiErrorCode.FiscalYearTaken, [companyName, candidate.year])
      : null,
    startDate:
      last && candidate.startDate !== addDays(last.endDate, 1)
        ? violation(EApiErrorCode.FiscalYearStartNotContiguous, [
            addDays(last.endDate, 1),
            last.year,
          ])
        : null,
  };
};

/** Bước 5 of UC 4.3 on a new year. `others` are the years the company has. */
export const findOpeningViolations = (
  candidate: IYearSpan,
  others: readonly IYearSpan[],
  companyName: string,
): ISpanViolation[] =>
  composeSpanViolations(
    candidate,
    findOpeningPlace(candidate, [...others].sort(byStartDate), companyName),
    others.length === 0,
  );

/** The years right before and right after the one being changed; `null` for none. */
export interface IYearNeighbours {
  previous: IYearSpan | null;
  next: IYearSpan | null;
}

/** 5a, 1b and 1a against the two years the changed one stands between. */
const findEditPlace = (
  candidate: IYearSpan,
  { previous, next }: IYearNeighbours,
  companyName: string,
): TPlaceViolations => ({
  year:
    previous?.year === candidate.year || next?.year === candidate.year
      ? violation(EApiErrorCode.FiscalYearTaken, [companyName, candidate.year])
      : null,
  startDate:
    previous && candidate.startDate !== addDays(previous.endDate, 1)
      ? violation(EApiErrorCode.FiscalYearGapWithPrevious, [candidate.year, previous.year])
      : null,
  endDate:
    next && addDays(candidate.endDate, 1) !== next.startDate
      ? violation(EApiErrorCode.FiscalYearGapWithNext, [candidate.year, next.year])
      : null,
});

/**
 * Luồng sửa 1: 1b and 1a, then the checks of the opening again. A year with none before it is the
 * company's first.
 */
export const findEditViolations = (
  candidate: IYearSpan,
  neighbours: IYearNeighbours,
  companyName: string,
): ISpanViolation[] =>
  composeSpanViolations(
    candidate,
    findEditPlace(candidate, neighbours, companyName),
    neighbours.previous === null,
  );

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

/** The rules about the value of a later field; the others are about who may do what. */
const LATER_FIELD_BY_CODE: Partial<Record<EApiErrorCode, IFieldViolation['field']>> = {
  [EApiErrorCode.FirstPeriodOutsideYear]: 'firstPeriodStart',
  [EApiErrorCode.FsIssuedOnInvalid]: 'fsIssuedOn',
  [EApiErrorCode.FsIssuedOnCannotClear]: 'fsIssuedOn',
};

/**
 * Every field a save has wrong, in the order of the form (FIN-01 mục 6 dòng 8): the span, then what
 * `findFirstPeriodRefusal` and `findStatementsRefusal` found. A year that ends before it starts has
 * no period at all: that is told under its end, not again under the first period.
 */
export const composeFieldViolations = (
  span: readonly ISpanViolation[],
  later: readonly (IYearViolation | null)[],
): IFieldViolation[] => {
  const hasPeriods = !span.some(({ code }) => code === EApiErrorCode.FiscalYearEndNotAfterStart);
  const others = later.flatMap((found): IFieldViolation[] => {
    const field = found ? LATER_FIELD_BY_CODE[found.code] : undefined;
    const isTold = field === 'firstPeriodStart' && !hasPeriods;
    return found && field && !isTold ? [{ field, ...found }] : [];
  });
  return [...span, ...others];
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
