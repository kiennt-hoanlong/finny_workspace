import {
  CATCH_UP_LAST_DAY,
  EApiErrorCode,
  ENumberingChoiceStatus,
  ENumberingRowFilter,
  ENumberResetCycle,
  findNumberingIssues,
  formatDocumentNumber,
  INumberingFormat,
  INumberingRuleInput,
  INumberingRuleView,
} from '@finny/shared';
import { addDays, addMonths, firstOfMonth } from '../../common/rules/calendar';
import {
  composeCycle,
  INumberingCycle,
  INumberingYear,
  NEVER_CYCLE_KEY,
} from '../journal/journal-numbering.rules';

/** QT-73 h: the first day the system numbers documents, after the catch-up. */
export const FIRST_NUMBERED_DAY = addDays(CATCH_UP_LAST_DAY, 1);

/** A refusal of 4.17, as the service throws it. */
export interface INumberingRefusal {
  code: EApiErrorCode;
  mentions: string[];
}

/** A row of `numbering_rules`, its days as `YYYY-MM-DD`. */
export interface IStoredNumberingRule {
  id: string;
  prefix: string | null;
  pattern: string;
  seqLength: number;
  resetCycle: ENumberResetCycle;
  startNumber: number;
  effectiveFrom: string;
  effectiveTo: string | null;
  choiceStatus: ENumberingChoiceStatus;
  lockedAt: Date | null;
}

export type TNumberingFormatWithCycle = INumberingFormat & { resetCycle: ENumberResetCycle };

/** What a row of the screen is made of: a voucher type of the company, or its entry numbers. */
export interface INumberingRowFacts {
  /** Latest effective date first. */
  rules: IStoredNumberingRule[];
  /** QT-43: what numbers the type, or the entries, while the company stored no rule. */
  suggestion: TNumberingFormatWithCycle;
  /** QT-73 a: the suggestion gave a number after the catch-up. */
  isSuggestionLocked: boolean;
  isJournal: boolean;
  years: readonly INumberingYear[];
  /** `lastIssued` of the sequences of the type, or the entry counters, by cycle key. */
  lastIssuedByCycle: ReadonlyMap<string, number>;
  today: string;
}

/**
 * QT-73 h: numbers of a cycle up to 2026 were caught up (the payroll ones of 4.16 included) and lock
 * no rule. A sequence that never restarts holds no number before 2027: FIN-13 gives none then.
 */
export const isCatchUpCycle = (cycleKey: string): boolean =>
  cycleKey !== NEVER_CYCLE_KEY && cycleKey.slice(0, 4) <= CATCH_UP_LAST_DAY.slice(0, 4);

/** The day the sample number of a suggestion is dated: its first number is given then at best. */
export const composeSuggestionDay = (today: string): string =>
  today > FIRST_NUMBERED_DAY ? today : FIRST_NUMBERED_DAY;

/** `dd/mm/yyyy`, as the messages of 4.17 write a day. */
export const formatDisplayDay = (day: string): string => day.split('-').toReversed().join('/');

/**
 * The rule the row is in now, among rules latest first: the last one started by today, else the
 * one that starts first.
 */
export const pickRuleInForce = <TRule extends { effectiveFrom: string | null }>(
  rules: readonly TRule[],
  today: string,
): TRule | undefined =>
  rules.find(({ effectiveFrom }) => effectiveFrom === null || effectiveFrom <= today) ??
  rules.at(-1);

/** 4.17 bước 1: the filter on the choice of the rule in force, or on any rule locked. */
export const matchesRowFilter = (
  rules: readonly INumberingRuleView[],
  filter: ENumberingRowFilter,
  today: string,
): boolean => {
  if (filter === ENumberingRowFilter.All) {
    return true;
  }
  if (filter === ENumberingRowFilter.Locked) {
    return rules.some(({ isLocked }) => isLocked);
  }
  return pickRuleInForce(rules, today)?.choiceStatus === filter;
};

const holdingYear = (years: readonly INumberingYear[], day: string): INumberingYear | null =>
  years.find(({ startDate, endDate }) => startDate <= day && day <= endDate) ?? null;

/** The cycle a day falls in, as FIN-13 numbers it (FIN-02 QT-71 c). */
const cycleOf = (
  resetCycle: ENumberResetCycle,
  day: string,
  years: readonly INumberingYear[],
): INumberingCycle => composeCycle(resetCycle, day, holdingYear(years, day));

/**
 * The first number a rule gives on `day`: the next one of the sequence of its cycle when FIN-13
 * goes on with one (QT-73 d), else 1.
 */
export const composeFirstNumber = (
  rule: TNumberingFormatWithCycle,
  day: string,
  years: readonly INumberingYear[],
  lastIssuedByCycle: ReadonlyMap<string, number>,
): string => {
  const cycle = cycleOf(rule.resetCycle, day, years);
  return formatDocumentNumber(rule, cycle, (lastIssuedByCycle.get(cycle.key) ?? 0) + 1);
};

const composeSample = (
  rule: INumberingFormat & { resetCycle: ENumberResetCycle },
  day: string,
  years: readonly INumberingYear[],
  seq: number,
): string => formatDocumentNumber(rule, cycleOf(rule.resetCycle, day, years), seq);

/**
 * The rules of a row, latest first, or the suggestion when the company stored none. The sample is
 * the first number a rule gives (Bảng 4.17a dòng 10): from its start number, or for a rule that
 * follows another and has given nothing yet, the next one of the sequence FIN-13 goes on with.
 */
export const composeRuleViews = (facts: INumberingRowFacts): INumberingRuleView[] => {
  const { rules, suggestion, years, today } = facts;
  if (rules.length === 0) {
    return [
      {
        id: null,
        ...suggestion,
        startNumber: 1,
        effectiveFrom: null,
        effectiveTo: null,
        choiceStatus: ENumberingChoiceStatus.Suggested,
        isLocked: facts.isSuggestionLocked,
        sampleNumber: composeSample(suggestion, composeSuggestionDay(today), years, 1),
      },
    ];
  }
  return rules.map((rule, index) => {
    const format = { ...rule, prefix: rule.prefix ?? '' };
    const isLocked = rule.lockedAt !== null;
    const isFirst = index === rules.length - 1;
    const sampleNumber =
      isFirst || isLocked || facts.isJournal
        ? composeSample(format, rule.effectiveFrom, years, rule.startNumber)
        : composeFirstNumber(format, rule.effectiveFrom, years, facts.lastIssuedByCycle);
    return {
      id: rule.id,
      prefix: format.prefix,
      pattern: rule.pattern,
      seqLength: rule.seqLength,
      resetCycle: rule.resetCycle,
      startNumber: rule.startNumber,
      effectiveFrom: rule.effectiveFrom,
      effectiveTo: rule.effectiveTo,
      choiceStatus: rule.choiceStatus,
      isLocked,
      sampleNumber,
    };
  });
};

/** The last number the current cycle gave, as the rule in force prints it; `null` when none. */
export interface ILastIssued {
  lastIssued: number | null;
  lastIssuedNumber: string | null;
}

/**
 * Đổi từ ngày: how far the rule in force (or the suggestion) went in its cycle of today, counted
 * from the first numbered day at the earliest (QT-73 h).
 */
export const composeLastIssued = (facts: INumberingRowFacts): ILastIssued => {
  const day = composeSuggestionDay(facts.today);
  const inForce = pickRuleInForce(facts.rules, day);
  const rule =
    inForce === undefined ? facts.suggestion : { ...inForce, prefix: inForce.prefix ?? '' };
  const from = inForce !== undefined && inForce.effectiveFrom > day ? inForce.effectiveFrom : day;
  const cycle = cycleOf(rule.resetCycle, from, facts.years);
  const lastIssued = facts.lastIssuedByCycle.get(cycle.key) ?? 0;
  if (lastIssued <= 0) {
    return { lastIssued: null, lastIssuedNumber: null };
  }
  return { lastIssued, lastIssuedNumber: formatDocumentNumber(rule, cycle, lastIssued) };
};

export interface IDraftContext {
  /** The entry numbers (QT-75). */
  isJournal: boolean;
  /**
   * No other rule of the type at the company: it starts on the first numbered day (QT-73 h), and its
   * start number may differ from 1 (QT-73 e).
   */
  isFirstRule: boolean;
}

const valueFixed: INumberingRefusal = { code: EApiErrorCode.NumberingValueFixed, mentions: [] };

/** 5a to 5f, 5h in the order 4.17 checks them, then the values a rule may not take. */
export const findDraftRefusal = (
  input: INumberingRuleInput,
  { isJournal, isFirstRule }: IDraftContext,
): INumberingRefusal | null => {
  const [issue] = findNumberingIssues({ ...input, prefix: input.prefix ?? '' });
  if (issue !== undefined) {
    return {
      code: EApiErrorCode.NumberingRuleInvalid,
      mentions: issue.part === undefined ? [issue.issue] : [issue.issue, issue.part],
    };
  }
  if (isJournal && (input.resetCycle !== ENumberResetCycle.Yearly || input.startNumber !== 1)) {
    return valueFixed;
  }
  if (isFirstRule ? input.effectiveFrom !== FIRST_NUMBERED_DAY : input.startNumber !== 1) {
    return valueFixed;
  }
  return null;
};

/** The rule a new one follows: its cycle and the day it starts. */
export interface IChangeBase {
  resetCycle: ENumberResetCycle;
  effectiveFrom: string;
}

/**
 * QT-73 c: the first day of the cycle after the one in force, counted from today or from the start
 * of the old rule when that is later. A yearly cycle follows the fiscal years of the company; past
 * the last one it ends with, the day after it, and with none, the next calendar year.
 */
const composeNextCycleDay = (
  { resetCycle, effectiveFrom }: IChangeBase,
  today: string,
  years: readonly INumberingYear[],
): string => {
  const from = today > effectiveFrom ? today : effectiveFrom;
  if (resetCycle === ENumberResetCycle.Monthly) {
    return addMonths(firstOfMonth(from), 1);
  }
  const current = holdingYear(years, from);
  if (current === null) {
    return `${Number(from.slice(0, 4)) + 1}-01-01`;
  }
  return addDays(current.endDate, 1);
};

export interface IChangeDateAsk {
  base: IChangeBase;
  day: string;
  today: string;
  years: readonly INumberingYear[];
  /** The type the 5g message names; empty for the entry numbers. */
  typeName: string;
}

/** Đổi từ ngày 3b, then 3a, then a day the old rule already holds (5g). */
export const findChangeDateRefusal = ({
  base,
  day,
  today,
  years,
  typeName,
}: IChangeDateAsk): INumberingRefusal | null => {
  if (day < today) {
    return { code: EApiErrorCode.NumberingEffectiveDatePast, mentions: [] };
  }
  if (base.resetCycle !== ENumberResetCycle.Never) {
    const required = composeNextCycleDay(base, today, years);
    if (day !== required) {
      return {
        code: EApiErrorCode.NumberingNotNextCycle,
        mentions: [base.resetCycle, formatDisplayDay(required)],
      };
    }
  }
  if (day <= base.effectiveFrom) {
    return {
      code: EApiErrorCode.NumberingEffectiveDateTaken,
      mentions: [typeName, formatDisplayDay(day)],
    };
  }
  return null;
};

/** A document number sequence of a voucher type, as 4.10 3e reads it. */
export interface ISuggestionSequence {
  companyId: string;
  numberingRuleId: string | null;
  firstIssuedAt: Date | null;
  cycleKey: string;
}

/**
 * 4.10 3e, QT-73 a: the companies that gave a number by the suggestion of a type and set no rule of
 * their own, with their first such number. Their suggestion is locked, so a new suggestion of the
 * type must not reach them.
 */
export const pickKeptSuggestions = (
  sequences: readonly ISuggestionSequence[],
  companiesWithRules: ReadonlySet<string>,
): { companyId: string; lockedAt: Date }[] => {
  const firstByCompany = new Map<string, Date>();
  for (const { companyId, numberingRuleId, firstIssuedAt, cycleKey } of sequences) {
    const isBySuggestion =
      numberingRuleId === null && firstIssuedAt !== null && !isCatchUpCycle(cycleKey);
    const known = firstByCompany.get(companyId);
    if (
      isBySuggestion &&
      !companiesWithRules.has(companyId) &&
      (known ?? firstIssuedAt) >= firstIssuedAt
    ) {
      firstByCompany.set(companyId, firstIssuedAt);
    }
  }
  return [...firstByCompany].map(([companyId, lockedAt]) => ({ companyId, lockedAt }));
};
