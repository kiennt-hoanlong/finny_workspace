import {
  composeNumberingPattern,
  composeSuggestedNumbering,
  ENumberingIssue,
  ENumberingPart,
  ENumberingRowFilter,
  ENumberResetCycle,
  formatDocumentNumber,
  matchesRowFilter,
  parseNumberingPattern,
  pickRuleInForce,
} from '@finny/shared';

import { readIsoDate } from '@mindra-ui';

import { JOURNAL_ROW_KEY } from './config';

import type {
  IFiscalYearView,
  INumberingFormat,
  INumberingIssue,
  INumberingRow,
  INumberingRuleView,
  IVoucherTypeNumberingDefault,
  TNumberingPiece,
} from '@finny/shared';

import type { TNumberingField, TNumberingRowAction } from './types';

export const getNumberingRowKey = (row: INumberingRow): string =>
  row.voucherType?.id ?? JOURNAL_ROW_KEY;

/**
 * QT-93 a: the filter of the screen once a write left a row with `rules`. Kept while it still shows
 * the row, else the one of the rule now in force. `today` is `YYYY-MM-DD`.
 */
export const pickFilterShowing = (
  rules: readonly INumberingRuleView[],
  filter: ENumberingRowFilter,
  today: string,
): ENumberingRowFilter => {
  if (matchesRowFilter(rules, filter, today)) return filter;
  return pickRuleInForce(rules, today)?.choiceStatus ?? ENumberingRowFilter.All;
};

/** The rule a write acts on: the latest, in force now or next (Đổi từ ngày 4). */
export const getCurrentRule = (row: INumberingRow): INumberingRuleView | undefined => row.rules[0];

const SEPARATOR_NAMES: Readonly<Record<string, string>> = {
  '-': 'dash',
  '/': 'slash',
  '.': 'dot',
  _: 'underscore',
  ' ': 'space',
};

/** The name of a separator in the locale files (`separator.<name>`). */
export const getSeparatorName = (text: string): string => SEPARATOR_NAMES[text] ?? 'dash';

/**
 * The words of a pattern, piece by piece, as keys of the locale files: "Tiền tố, gạch ngang, số
 * thứ tự" (Figma 681:60726). `null` when it holds anything else.
 */
export const getPatternWordKeys = (pattern: string): string[] | null =>
  parseNumberingPattern(pattern)?.map((piece) =>
    piece.kind === 'part' ? `word.${piece.part}` : `separator.${getSeparatorName(piece.text)}`,
  ) ?? null;

/** The parts a pattern holds: their insert buttons are dimmed (4.17 bước 4). */
export const getPatternParts = (pieces: readonly TNumberingPiece[]): ENumberingPart[] =>
  pieces.flatMap((piece) => (piece.kind === 'part' ? [piece.part] : []));

/** 5h: the part a pattern would hold twice once `added` goes in, if any. */
export const findRepeatedPart = (
  pieces: readonly TNumberingPiece[],
  added: readonly TNumberingPiece[],
): ENumberingPart | undefined => {
  const parts = getPatternParts([...pieces, ...added]);
  return parts.find((part, index) => parts.indexOf(part) !== index);
};

export const appendNumberingPieces = (pattern: string, added: readonly TNumberingPiece[]): string =>
  composeNumberingPattern([...(parseNumberingPattern(pattern) ?? []), ...added]);

/** Bảng 4.17a: the field each check of 4.17 5a to 5h is told under. */
export const getNumberingIssueField = (issue: ENumberingIssue): TNumberingField => {
  switch (issue) {
    case ENumberingIssue.LengthOutOfRange:
      return 'seqLength';
    case ENumberingIssue.StartBelowOne:
      return 'startNumber';
    case ENumberingIssue.PrefixMissing:
      return 'prefix';
    default:
      return 'pattern';
  }
};

/** The sentence of a check, as a key of the locale files; 5h names the part written twice. */
export const getNumberingIssueKey = ({ issue, part }: INumberingIssue): string =>
  issue === ENumberingIssue.PartRepeated
    ? `numberingRule:issue.${issue}.${part ?? ENumberingPart.Sequence}`
    : `numberingRule:issue.${issue}`;

/** What a sample number reads of a fiscal year. */
export type TNumberingYear = Pick<IFiscalYearView, 'year' | 'startDate' | 'endDate'>;

export interface INumberingWay {
  resetCycle: ENumberResetCycle;
  /** QT-72 b: the first way is the type's own suggestion. */
  isDefault: boolean;
  format: INumberingFormat;
}

const CYCLES = Object.values(ENumberResetCycle);

/**
 * Bảng 4.17b: the type's own suggestion first, then the suggestions of the other two cycles with
 * the type's prefix, in the order Theo năm, Theo năm và tháng, Liên tục.
 */
export const composeNumberingWays = (type: IVoucherTypeNumberingDefault): INumberingWay[] => {
  const own = composeSuggestedNumbering(type);
  const others = CYCLES.filter((cycle) => cycle !== own.resetCycle).map((resetCycle) =>
    composeSuggestedNumbering({
      defaultPrefix: type.defaultPrefix,
      defaultResetCycle: resetCycle,
      suggestedPattern: null,
      suggestedSeqLength: null,
    }),
  );
  return [own, ...others].map(({ resetCycle, ...format }, index) => ({
    resetCycle,
    isDefault: index === 0,
    format,
  }));
};

/** The year FIN-13 prints on a number of `day` (QT-71 c): its fiscal year, else the calendar one. */
export const getNumberingYear = (day: string, years: readonly TNumberingYear[]): number =>
  years.find(({ startDate, endDate }) => startDate <= day && day <= endDate)?.year ??
  Number(day.slice(0, 4));

export interface INumberingDraft extends INumberingFormat {
  resetCycle: ENumberResetCycle;
  startNumber: number | null;
  /** As `DateInput` holds it, `''` while empty: `YYYY-MM-DD`, or a text that is no day. */
  effectiveFrom: string;
}

/** Whether a way is what the form holds. */
export const isWayChosen = (way: INumberingWay, draft: INumberingDraft): boolean =>
  way.resetCycle === draft.resetCycle &&
  way.format.pattern === draft.pattern &&
  way.format.seqLength === draft.seqLength &&
  way.format.prefix === draft.prefix;

/**
 * Bảng 4.17a dòng 10: the first number the rule gives, at its effective date (`today` while the
 * date is empty or no real day).
 */
export const composeSampleNumber = (
  draft: INumberingDraft,
  today: string,
  years: readonly TNumberingYear[],
): string => {
  const date = readIsoDate(draft.effectiveFrom) ?? today;
  return formatDocumentNumber(
    draft,
    { year: getNumberingYear(date, years), month: Number(date.slice(5, 7)) },
    draft.startNumber ?? 1,
  );
};

/**
 * The sample of Đổi từ ngày: when the rule in force and the new one both never restart, FIN-13 goes
 * on with the same sequence (QT-73 d), so the first number follows the last one given.
 */
export const composeChangeSampleNumber = (
  row: INumberingRow,
  draft: INumberingDraft,
  today: string,
  years: readonly TNumberingYear[],
): string => {
  const isContinued =
    getCurrentRule(row)?.resetCycle === ENumberResetCycle.Never &&
    draft.resetCycle === ENumberResetCycle.Never &&
    row.lastIssued !== null;
  const startNumber = isContinued ? (row.lastIssued ?? 0) + 1 : draft.startNumber;
  return composeSampleNumber({ ...draft, startNumber }, today, years);
};

/** The first day of the month after `today` (`YYYY-MM-DD`). */
const getNextMonthStart = (today: string): string => {
  const year = Number(today.slice(0, 4));
  const month = Number(today.slice(5, 7));
  const next = month === 12 ? { year: year + 1, month: 1 } : { year, month: month + 1 };
  return `${String(next.year)}-${String(next.month).padStart(2, '0')}-01`;
};

/**
 * Đổi từ ngày bước 2: the date the new rule may start, filled in when the cycle tells it: the next
 * month, or today for a rule that never restarts. A yearly rule waits for the user, who knows the
 * fiscal year (3a names the date otherwise).
 */
export const getChangeDefaultDate = (cycle: ENumberResetCycle, today: string): string => {
  switch (cycle) {
    case ENumberResetCycle.Monthly:
      return getNextMonthStart(today);
    case ENumberResetCycle.Never:
      return today;
    default:
      return '';
  }
};

export interface INumberingRowActions {
  primary: Extract<TNumberingRowAction, 'setup' | 'changeFromDate'> | null;
  /** Xóa: a stored rule; on a locked one the press only tells Xóa 2a (QT-73 a). */
  deletable: INumberingRuleView | null;
}

/** The buttons of a row, by the cells of FIN-02 the user may write with (4.17 kích hoạt). */
export const getNumberingRowActions = (
  row: INumberingRow,
  { canUpdate, canDelete }: { canUpdate: boolean; canDelete: boolean },
): INumberingRowActions => {
  const rule = getCurrentRule(row);
  if (!rule) return { primary: null, deletable: null };
  const primary = rule.isLocked ? 'changeFromDate' : 'setup';
  const isDeletable = canDelete && (rule.isLocked || rule.id !== null);
  return { primary: canUpdate ? primary : null, deletable: isDeletable ? rule : null };
};

/** QT-73 e: only the first rule of a type may start past 1; Đổi từ ngày and QT-75 start at 1. */
export const isStartNumberFixed = (row: INumberingRow, isChange: boolean): boolean =>
  isChange || row.voucherType === null || row.rules.length > 1;

/**
 * QT-73 h: the first rule of a row starts on 01/01/2027, whether it is set up from the suggestion or
 * replaces the only rule stored. A rule after another one, or Đổi từ ngày, takes its own date.
 */
export const isEffectiveDateFixed = (row: INumberingRow, isChange: boolean): boolean =>
  !isChange && row.rules.length <= 1;
