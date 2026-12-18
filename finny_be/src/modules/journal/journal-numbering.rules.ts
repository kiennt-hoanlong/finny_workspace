import { CATCH_UP_LAST_DAY } from '@finny/shared';
import { NumberResetCycle } from '@prisma/client';

/**
 * The parts a numbering pattern is made of (FIN-02 QT-71 a, Bảng 4.17a row 5); anything else in the
 * pattern is a separator, printed as it is. FIN-02 has no screen writing `numbering_rules.pattern`
 * yet: this is the spelling FIN-13 reads, to be agreed with FIN-02 when it builds UC 4.17.
 */
export const NUMBERING_PATTERN_TOKENS = {
  prefix: '{PREFIX}',
  year: '{YYYY}',
  shortYear: '{YY}',
  month: '{MM}',
  sequence: '{SEQ}',
} as const;

const TOKEN_PATTERN = /\{(?:PREFIX|YYYY|YY|MM|SEQ)\}/g;

/** How the numbers of a rule look. */
export interface INumberingFormat {
  /** Empty when the rule has none. */
  prefix: string;
  pattern: string;
  /** 3 to 10 digits, zeros added in front (FIN-02 QT-70 b). */
  seqLength: number;
}

/** The rule a number is given by: a row of `numbering_rules`, or a suggestion that has none. */
export interface INumberingRule extends INumberingFormat {
  /** `null` under the suggestion of the voucher type (QT-10 d) or the default entry numbers. */
  id: string | null;
  resetCycle: NumberResetCycle;
  startNumber: number;
  /** `null` for a suggestion. */
  effectiveFrom: string | null;
  /** No rule of the same type at the company starts before it (FIN-02 QT-73 e). */
  isFirst: boolean;
  /** It gave a number already, and FIN-02 keeps it as it is (FIN-02 QT-73 a). */
  isLocked: boolean;
}

/** A row of `numbering_rules`, its days as `YYYY-MM-DD`. */
export interface INumberingRuleRow {
  id: string;
  prefix: string | null;
  pattern: string;
  seqLength: number;
  resetCycle: NumberResetCycle;
  startNumber: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  lockedAt: Date | null;
}

/** The suggestion a voucher type carries for a company that set no rule (QT-10 d, QT-43). */
export interface IVoucherTypeSuggestion {
  defaultPrefix: string | null;
  defaultResetCycle: NumberResetCycle;
  suggestedPattern: string | null;
  suggestedSeqLength: number | null;
}

/** The fiscal year that holds a day, which yearly numbers print (FIN-02 QT-71 c). */
export interface INumberingYear {
  id: string;
  year: number;
  startDate: string;
  endDate: string;
}

const {
  prefix: PREFIX,
  year: YEAR,
  shortYear: SHORT_YEAR,
  month: MONTH,
  sequence: SEQUENCE,
} = NUMBERING_PATTERN_TOKENS;

/** Bảng 4.17b: the three ways FIN-02 suggests, the first being the default of a type. */
const SUGGESTED_FORMATS: Readonly<Record<NumberResetCycle, Omit<INumberingFormat, 'prefix'>>> = {
  [NumberResetCycle.YEARLY]: { pattern: `${PREFIX}-${YEAR}-${SEQUENCE}`, seqLength: 5 },
  [NumberResetCycle.MONTHLY]: {
    pattern: `${PREFIX}${SHORT_YEAR}${MONTH}/${SEQUENCE}`,
    seqLength: 4,
  },
  [NumberResetCycle.NEVER]: { pattern: `${PREFIX}-${SEQUENCE}`, seqLength: 6 },
};

/** QT-08 f, FIN-02 QT-75: entry numbers such as BT-2027-00001 until the company sets its own. */
export const DEFAULT_ENTRY_NUMBERING: INumberingRule = {
  id: null,
  prefix: 'BT',
  ...SUGGESTED_FORMATS[NumberResetCycle.YEARLY],
  resetCycle: NumberResetCycle.YEARLY,
  startNumber: 1,
  effectiveFrom: null,
  isFirst: true,
  isLocked: false,
};

const toRule = (row: INumberingRuleRow, isFirst: boolean): INumberingRule => ({
  id: row.id,
  prefix: row.prefix ?? '',
  pattern: row.pattern,
  seqLength: row.seqLength,
  resetCycle: row.resetCycle,
  startNumber: row.startNumber,
  effectiveFrom: row.effectiveFrom,
  isFirst,
  isLocked: row.lockedAt !== null,
});

const byEffectiveFrom = (rows: readonly INumberingRuleRow[]): INumberingRuleRow[] =>
  [...rows].sort((a, b) => a.effectiveFrom.localeCompare(b.effectiveFrom));

/**
 * The row in force on a day (QT-10 a): the last one started by then, unless FIN-02 ended it. A day
 * no row covers has none.
 */
export const pickRuleInForce = (
  rows: readonly INumberingRuleRow[],
  day: string,
): INumberingRule | null => {
  const sorted = byEffectiveFrom(rows);
  const index = sorted.findLastIndex(({ effectiveFrom }) => effectiveFrom <= day);
  const row = sorted[index];
  if (row === undefined || (row.effectiveTo !== null && row.effectiveTo < day)) {
    return null;
  }
  return toRule(row, index === 0);
};

const suggestionOf = (type: IVoucherTypeSuggestion): INumberingRule => {
  const suggested = SUGGESTED_FORMATS[type.defaultResetCycle];
  const prefix = type.defaultPrefix ?? '';
  return {
    id: null,
    prefix,
    // A type with no prefix of its own would print a lone separator first.
    pattern:
      type.suggestedPattern ??
      (prefix === '' ? suggested.pattern.replace(`${PREFIX}-`, '') : suggested.pattern),
    seqLength: type.suggestedSeqLength ?? suggested.seqLength,
    resetCycle: type.defaultResetCycle,
    startNumber: 1,
    effectiveFrom: null,
    isFirst: true,
    isLocked: false,
  };
};

/**
 * How the documents of a voucher type dated `day` are numbered, or `null` when the system gives
 * them no number and the user types the original one: a document caught up from before Finny
 * (QT-10 k, FIN-02 QT-73 h), or dated before the first rule of the type starts (D-05). Otherwise the
 * rule in force, else the suggestion of the type (QT-10 d).
 */
export const pickDocumentRule = (
  rows: readonly INumberingRuleRow[],
  type: IVoucherTypeSuggestion,
  day: string,
): INumberingRule | null => {
  const first = byEffectiveFrom(rows)[0];
  if (day <= CATCH_UP_LAST_DAY || (first !== undefined && day < first.effectiveFrom)) {
    return null;
  }
  return pickRuleInForce(rows, day) ?? suggestionOf(type);
};

/** Entry numbers are always given (QT-08 a): by the rule in force, else as BT-2027-00001. */
export const pickEntryRule = (rows: readonly INumberingRuleRow[], day: string): INumberingRule =>
  pickRuleInForce(rows, day) ?? DEFAULT_ENTRY_NUMBERING;

/** How the numbers asked for are given on a day, and the year they belong to. */
export interface INumberingLookup {
  /**
   * The rule in force (FIN-02 QT-73 f), or the suggestion when the company set none. `null` when
   * the system gives no document number that day (QT-10 k) or the voucher type does not exist.
   */
  rule: INumberingRule | null;
  /** The fiscal year of the company that holds the day, if it has one. */
  fiscalYear: INumberingYear | null;
  /** The name of the voucher type; `null` for entry numbers and a type that does not exist. */
  voucherTypeName: string | null;
}

/** One numbering cycle of a sequence (QT-10 c), and what its numbers print. */
export interface INumberingCycle {
  /** `2027`, `2027-03` or `ALL`. */
  key: string;
  /** The year numbers print: that of the fiscal year holding the day (FIN-02 QT-71 c). */
  year: number;
  /** 1 to 12: the month of the day. */
  month: number;
  /** The days of the cycle; `null` for a sequence that never starts again. */
  firstDay: string | null;
  lastDay: string | null;
}

export const NEVER_CYCLE_KEY = 'ALL';

const lastDayOfMonth = (yearMonth: string): string => {
  const [year, month] = yearMonth.split('-').map(Number);
  const days = new Date(Date.UTC(year ?? 0, month ?? 0, 0)).getUTCDate();
  return `${yearMonth}-${String(days).padStart(2, '0')}`;
};

/**
 * The cycle a day falls in. Yearly cycles follow the fiscal year (FIN-02 QT-71 c); a day no fiscal
 * year holds counts in its calendar year. Without a rule (a document caught up, typed by hand) the
 * cycle is the calendar year of the day, the one its number must not repeat in (M-07).
 */
export const composeCycle = (
  resetCycle: NumberResetCycle | null,
  day: string,
  fiscalYear: INumberingYear | null,
): INumberingCycle => {
  const calendarYear = day.slice(0, 4);
  const year = fiscalYear?.year ?? Number(calendarYear);
  const month = Number(day.slice(5, 7));
  if (resetCycle === NumberResetCycle.NEVER) {
    return { key: NEVER_CYCLE_KEY, year, month, firstDay: null, lastDay: null };
  }
  if (resetCycle === NumberResetCycle.MONTHLY) {
    const key = day.slice(0, 7);
    return { key, year, month, firstDay: `${key}-01`, lastDay: lastDayOfMonth(key) };
  }
  if (resetCycle === NumberResetCycle.YEARLY && fiscalYear !== null) {
    const { startDate, endDate } = fiscalYear;
    return { key: String(fiscalYear.year), year, month, firstDay: startDate, lastDay: endDate };
  }
  return {
    key: calendarYear,
    year: Number(calendarYear),
    month,
    firstDay: `${calendarYear}-01-01`,
    lastDay: `${calendarYear}-12-31`,
  };
};

const holdsDay = ({ firstDay, lastDay }: INumberingCycle, day: string): boolean =>
  firstDay === null || lastDay === null || (firstDay <= day && day <= lastDay);

/**
 * `lastIssued` of a sequence opened now (data-design 3.8): the start number less one in the first
 * cycle of the first rule of a type at a company, 0 anywhere else (FIN-02 QT-73 e, QT-74 b).
 */
export const composeOpeningLastIssued = (rule: INumberingRule, cycle: INumberingCycle): number =>
  rule.id !== null &&
  rule.isFirst &&
  rule.effectiveFrom !== null &&
  holdsDay(cycle, rule.effectiveFrom)
    ? rule.startNumber - 1
    : 0;

const TOKEN_VALUES: Readonly<
  Record<string, (format: INumberingFormat, cycle: INumberingCycle, seq: number) => string>
> = {
  [PREFIX]: ({ prefix }) => prefix,
  [YEAR]: (_format, { year }) => String(year).padStart(4, '0'),
  [SHORT_YEAR]: (_format, { year }) => String(year % 100).padStart(2, '0'),
  [MONTH]: (_format, { month }) => String(month).padStart(2, '0'),
  // Past its length the number grows by a digit rather than stop (FIN-02 QT-70 d).
  [SEQUENCE]: ({ seqLength }, _cycle, seq) => String(seq).padStart(seqLength, '0'),
};

const renderTokens = (
  text: string,
  format: INumberingFormat,
  cycle: INumberingCycle,
  seq: number,
): string =>
  text.replace(TOKEN_PATTERN, (token) => {
    const value = TOKEN_VALUES[token];
    return value === undefined ? token : value(format, cycle, seq);
  });

/**
 * The number `seq` of a sequence, printed by its rule. A pattern without the sequence would print
 * the same number for every document: FIN-02 refuses to save one (QT-71 b).
 */
export const formatSequenceNumber = (
  format: INumberingFormat,
  cycle: INumberingCycle,
  seq: number,
): string => {
  if (!format.pattern.includes(SEQUENCE)) {
    throw new Error(`The numbering pattern "${format.pattern}" has no ${SEQUENCE}`);
  }
  return renderTokens(format.pattern, format, cycle, seq);
};

const escapeForRegExp = (text: string): string => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/**
 * QT-10 i: the place in the sequence of a number typed by hand, when it has the shape of the numbers
 * of the sequence (same prefix, same year and month of the cycle, the digits as the rule pads
 * them); `null` when it has another shape, and cannot meet a number the system gives.
 */
export const readSequenceNumber = (
  format: INumberingFormat,
  cycle: INumberingCycle,
  typed: string,
): number | null => {
  // What surrounds the sequence is matched as printed; the sequence is any run of digits.
  const parts = format.pattern
    .split(SEQUENCE)
    .map((part) => escapeForRegExp(renderTokens(part, format, cycle, 0)));
  const match = new RegExp(`^${parts.join('(\\d+)')}$`).exec(typed);
  const digits = match?.[1];
  if (digits === undefined) {
    return null;
  }
  const seq = Number(digits);
  return formatSequenceNumber(format, cycle, seq) === typed ? seq : null;
};

/** The numbers `count` new ones take after the counter moved to `lastSeq`: consecutive, ending there. */
export const composeIssuedRange = (lastSeq: number, count: number): number[] =>
  Array.from({ length: count }, (_value, index) => lastSeq - count + 1 + index);
