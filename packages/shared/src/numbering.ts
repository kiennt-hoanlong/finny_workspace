/**
 * FIN-02 numbering of documents and journal entries (UC 4.17, QT-43, QT-70 to QT-75). FIN-02 and
 * FIN-13 read and print a pattern with these functions only, so a sample number on screen is the
 * number FIN-13 gives. Values match the Prisma enums `NumberResetCycle` and `NumberingChoiceStatus`.
 */

export const ENumberResetCycle = {
  Yearly: 'YEARLY',
  Monthly: 'MONTHLY',
  Never: 'NEVER',
} as const;

export type ENumberResetCycle = (typeof ENumberResetCycle)[keyof typeof ENumberResetCycle];

/** QT-72 d. */
export const ENumberingChoiceStatus = {
  Suggested: 'SUGGESTED',
  Custom: 'CUSTOM',
} as const;

export type ENumberingChoiceStatus =
  (typeof ENumberingChoiceStatus)[keyof typeof ENumberingChoiceStatus];

/** QT-71 a: the parts a pattern is built from; anything else is a separator. */
export const ENumberingPart = {
  Prefix: 'PREFIX',
  Year: 'YEAR',
  ShortYear: 'SHORT_YEAR',
  Month: 'MONTH',
  Sequence: 'SEQUENCE',
} as const;

export type ENumberingPart = (typeof ENumberingPart)[keyof typeof ENumberingPart];

/** How a part is written in `numbering_rules.pattern` and `voucher_types.suggestedPattern`. */
export const NUMBERING_PART_TOKENS: Readonly<Record<ENumberingPart, string>> = {
  [ENumberingPart.Prefix]: '{PREFIX}',
  [ENumberingPart.Year]: '{YYYY}',
  [ENumberingPart.ShortYear]: '{YY}',
  [ENumberingPart.Month]: '{MM}',
  [ENumberingPart.Sequence]: '{SEQ}',
};

/** The characters a separator may hold. */
export const NUMBERING_SEPARATORS = ['-', '/', '.', '_', ' '] as const;

/** Bảng 4.17a. */
export const NUMBERING_PREFIX_MAX_LENGTH = 10;
export const NUMBERING_PATTERN_MAX_LENGTH = 60;
export const NUMBERING_SEQ_LENGTH_MIN = 3;
export const NUMBERING_SEQ_LENGTH_MAX = 10;
export const NUMBERING_LATEST_NUMBER_MAX_LENGTH = 50;
/** Bảng 4.10a dòng 10: a type with no length of its own. */
export const NUMBERING_DEFAULT_SEQ_LENGTH = 5;

export type TNumberingPiece =
  { kind: 'part'; part: ENumberingPart } | { kind: 'separator'; text: string };

const PART_BY_TOKEN: ReadonlyMap<string, ENumberingPart> = new Map(
  Object.entries(NUMBERING_PART_TOKENS).map(([part, token]) => [token, part as ENumberingPart]),
);

const SEPARATOR_SET: ReadonlySet<string> = new Set(NUMBERING_SEPARATORS);

/** The pieces of a pattern, or `null` when it holds anything but parts and separators. */
export const parseNumberingPattern = (pattern: string): TNumberingPiece[] | null => {
  const pieces: TNumberingPiece[] = [];
  let rest = pattern;
  while (rest.length > 0) {
    const token = /^\{[A-Z]+\}/.exec(rest)?.[0];
    const part = token === undefined ? undefined : PART_BY_TOKEN.get(token);
    if (token !== undefined && part !== undefined) {
      pieces.push({ kind: 'part', part });
      rest = rest.slice(token.length);
    } else if (SEPARATOR_SET.has(rest.charAt(0))) {
      pieces.push({ kind: 'separator', text: rest.charAt(0) });
      rest = rest.slice(1);
    } else {
      return null;
    }
  }
  return pieces;
};

export const composeNumberingPattern = (pieces: readonly TNumberingPiece[]): string =>
  pieces
    .map((piece) => (piece.kind === 'part' ? NUMBERING_PART_TOKENS[piece.part] : piece.text))
    .join('');

/** How the numbers of a rule look. */
export interface INumberingFormat {
  /** Empty when the rule has none. */
  prefix: string;
  pattern: string;
  seqLength: number;
}

/** The year and month a number prints: the fiscal year and the month of the document date. */
export interface INumberingStamp {
  year: number;
  month: number;
}

const printPart = (
  part: ENumberingPart,
  format: INumberingFormat,
  { year, month }: INumberingStamp,
  seq: number,
): string => {
  switch (part) {
    case ENumberingPart.Prefix:
      return format.prefix;
    case ENumberingPart.Year:
      return String(year).padStart(4, '0');
    case ENumberingPart.ShortYear:
      return String(year % 100).padStart(2, '0');
    case ENumberingPart.Month:
      return String(month).padStart(2, '0');
    default:
      // Past its length the number grows by a digit rather than stop (QT-70 d).
      return String(seq).padStart(format.seqLength, '0');
  }
};

/**
 * The number `seq` printed by a format. Tokens are replaced where they stand, so a pattern FIN-13
 * saved before FIN-02 checked it still prints.
 */
export const formatDocumentNumber = (
  format: INumberingFormat,
  stamp: INumberingStamp,
  seq: number,
): string =>
  format.pattern.replace(/\{[A-Z]+\}/g, (token) => {
    const part = PART_BY_TOKEN.get(token);
    return part === undefined ? token : printPart(part, format, stamp, seq);
  });

/** Why a rule cannot be saved (4.17 5a to 5f, 5h). */
export const ENumberingIssue = {
  /** 5h. */
  PartRepeated: 'PART_REPEATED',
  /** 5a. */
  SequenceMissing: 'SEQUENCE_MISSING',
  /** 5b. */
  YearMissing: 'YEAR_MISSING',
  /** 5c. */
  MonthMissing: 'MONTH_MISSING',
  /** 5d. */
  LengthOutOfRange: 'LENGTH_OUT_OF_RANGE',
  /** 5e. */
  StartBelowOne: 'START_BELOW_ONE',
  /** 5f. */
  PrefixMissing: 'PREFIX_MISSING',
} as const;

export type ENumberingIssue = (typeof ENumberingIssue)[keyof typeof ENumberingIssue];

export interface INumberingIssue {
  issue: ENumberingIssue;
  /** 5h: the part written twice. */
  part?: ENumberingPart;
}

export interface INumberingRuleDraft extends INumberingFormat {
  resetCycle: ENumberResetCycle;
  startNumber: number;
}

const findRepeatedPart = (parts: readonly ENumberingPart[]): ENumberingPart | undefined =>
  parts.find((part, index) => parts.indexOf(part) !== index);

const findPatternIssues = (
  parts: readonly ENumberingPart[],
  resetCycle: ENumberResetCycle,
): INumberingIssue[] => {
  const repeated = findRepeatedPart(parts);
  if (repeated !== undefined) {
    return [{ issue: ENumberingIssue.PartRepeated, part: repeated }];
  }
  if (!parts.includes(ENumberingPart.Sequence)) {
    return [{ issue: ENumberingIssue.SequenceMissing }];
  }
  const hasYear = parts.includes(ENumberingPart.Year) || parts.includes(ENumberingPart.ShortYear);
  if (resetCycle === ENumberResetCycle.Yearly && !hasYear) {
    return [{ issue: ENumberingIssue.YearMissing }];
  }
  if (
    resetCycle === ENumberResetCycle.Monthly &&
    (!hasYear || !parts.includes(ENumberingPart.Month))
  ) {
    return [{ issue: ENumberingIssue.MonthMissing }];
  }
  return [];
};

/**
 * What stops a rule from being saved, in the order 4.17 checks it. The pattern is expected to
 * parse (`parseNumberingPattern`); one that does not is a malformed request.
 */
export const findNumberingIssues = (draft: INumberingRuleDraft): INumberingIssue[] => {
  const pieces = parseNumberingPattern(draft.pattern) ?? [];
  const parts = pieces.flatMap((piece) => (piece.kind === 'part' ? [piece.part] : []));
  const issues = findPatternIssues(parts, draft.resetCycle);
  if (
    !Number.isInteger(draft.seqLength) ||
    draft.seqLength < NUMBERING_SEQ_LENGTH_MIN ||
    draft.seqLength > NUMBERING_SEQ_LENGTH_MAX
  ) {
    issues.push({ issue: ENumberingIssue.LengthOutOfRange });
  }
  if (draft.startNumber < 1) {
    issues.push({ issue: ENumberingIssue.StartBelowOne });
  }
  if (parts.includes(ENumberingPart.Prefix) && draft.prefix.trim() === '') {
    issues.push({ issue: ENumberingIssue.PrefixMissing });
  }
  return issues;
};

const {
  [ENumberingPart.Prefix]: PREFIX,
  [ENumberingPart.Year]: YEAR,
  [ENumberingPart.ShortYear]: SHORT_YEAR,
  [ENumberingPart.Month]: MONTH,
  [ENumberingPart.Sequence]: SEQ,
} = NUMBERING_PART_TOKENS;

/** Bảng 4.17b: the three ways FIN-02 suggests, by the cycle they restart on. */
export const SUGGESTED_NUMBERING_FORMATS: Readonly<
  Record<ENumberResetCycle, { pattern: string; seqLength: number }>
> = {
  [ENumberResetCycle.Yearly]: { pattern: `${PREFIX}-${YEAR}-${SEQ}`, seqLength: 5 },
  [ENumberResetCycle.Monthly]: { pattern: `${PREFIX}${SHORT_YEAR}${MONTH}/${SEQ}`, seqLength: 4 },
  [ENumberResetCycle.Never]: { pattern: `${PREFIX}-${SEQ}`, seqLength: 6 },
};

/** The default numbering a voucher type carries (Bảng 4.10a rows 3, 8, 9, 10). */
export interface IVoucherTypeNumberingDefault {
  defaultPrefix: string | null;
  defaultResetCycle: ENumberResetCycle;
  suggestedPattern: string | null;
  suggestedSeqLength: number | null;
}

/** QT-43 d, Bảng 4.10a dòng 9: the pattern of a type whose suggested pattern is left empty. */
export const DEFAULT_SUGGESTED_PATTERN =
  SUGGESTED_NUMBERING_FORMATS[ENumberResetCycle.Yearly].pattern;

/**
 * What a company that set no rule numbers a type by (QT-43 b to d). A type saved by FIN-02 always
 * has a pattern that fits its cycle and prefix (4.10 3d); for any other row the pattern of its cycle
 * is taken, without a lone separator when it has no prefix.
 */
export const composeSuggestedNumbering = (
  type: IVoucherTypeNumberingDefault,
): INumberingFormat & { resetCycle: ENumberResetCycle } => {
  const prefix = type.defaultPrefix ?? '';
  const suggested = SUGGESTED_NUMBERING_FORMATS[type.defaultResetCycle];
  return {
    prefix,
    pattern:
      type.suggestedPattern ??
      (prefix === '' ? suggested.pattern.replace(`${PREFIX}-`, '') : suggested.pattern),
    seqLength: type.suggestedSeqLength ?? suggested.seqLength,
    resetCycle: type.defaultResetCycle,
  };
};

/** 3b: what a latest number shows of the way it was numbered. */
export interface ILatestNumberReading extends INumberingFormat {
  resetCycle: ENumberResetCycle;
  /** The number after it, or 1 when the effective date is in a later cycle. */
  startNumber: number;
}

interface IDateParts {
  year: number | null;
  month: number | null;
}

export const isNumberingMonth = (text: string): boolean => Number(text) >= 1 && Number(text) <= 12;
export const isNumberingFullYear = (text: string): boolean => /^(19|20)\d\d$/.test(text);

/** A group of digits before the sequence: a year, a year and month, or nothing it can read. */
export const readNumberingDateGroup = (
  digits: string,
): { pieces: ENumberingPart[]; date: IDateParts } | null => {
  if (digits.length === 4 && isNumberingFullYear(digits)) {
    return { pieces: [ENumberingPart.Year], date: { year: Number(digits), month: null } };
  }
  if (
    digits.length === 6 &&
    isNumberingFullYear(digits.slice(0, 4)) &&
    isNumberingMonth(digits.slice(4))
  ) {
    return {
      pieces: [ENumberingPart.Year, ENumberingPart.Month],
      date: { year: Number(digits.slice(0, 4)), month: Number(digits.slice(4)) },
    };
  }
  if (digits.length === 4 && isNumberingMonth(digits.slice(2))) {
    return {
      pieces: [ENumberingPart.ShortYear, ENumberingPart.Month],
      date: { year: 2000 + Number(digits.slice(0, 2)), month: Number(digits.slice(2)) },
    };
  }
  if (digits.length === 2) {
    return {
      pieces: [ENumberingPart.ShortYear],
      date: { year: 2000 + Number(digits), month: null },
    };
  }
  return null;
};

const composeCycleOf = ({ year, month }: IDateParts): ENumberResetCycle => {
  if (year !== null && month !== null) {
    return ENumberResetCycle.Monthly;
  }
  return year === null ? ENumberResetCycle.Never : ENumberResetCycle.Yearly;
};

const isSameCycle = (cycle: ENumberResetCycle, date: IDateParts, effectiveFrom: string): boolean =>
  cycle === ENumberResetCycle.Never ||
  (date.year === Number(effectiveFrom.slice(0, 4)) &&
    (cycle === ENumberResetCycle.Yearly || date.month === Number(effectiveFrom.slice(5, 7))));

/**
 * 3a, 3b: the format, cycle and next number a number typed from before Finny shows, read against
 * the effective date `YYYY-MM-DD` of the rule. `null` when it cannot be read: no digits at the end,
 * letters after the prefix, a group of digits that is no date, a sequence outside 3 to 10 digits.
 */
export const readLatestNumber = (
  text: string,
  effectiveFrom: string,
): ILatestNumberReading | null => {
  const groups = text.trim().match(/[A-Za-z]+|\d+|[^A-Za-z\d]/g) ?? [];
  const last = groups.at(-1);
  if (last === undefined || !/^\d+$/.test(last)) {
    return null;
  }
  if (last.length < NUMBERING_SEQ_LENGTH_MIN || last.length > NUMBERING_SEQ_LENGTH_MAX) {
    return null;
  }
  const pieces: TNumberingPiece[] = [];
  const date: IDateParts = { year: null, month: null };
  let prefix = '';
  for (const [index, group] of groups.slice(0, -1).entries()) {
    if (/^[A-Za-z]+$/.test(group)) {
      if (index !== 0 || group.length > NUMBERING_PREFIX_MAX_LENGTH) {
        return null;
      }
      prefix = group;
      pieces.push({ kind: 'part', part: ENumberingPart.Prefix });
    } else if (/^\d+$/.test(group)) {
      const read = readNumberingDateGroup(group);
      if (read === null || date.year !== null) {
        return null;
      }
      Object.assign(date, read.date);
      pieces.push(...read.pieces.map((part) => ({ kind: 'part' as const, part })));
    } else if (SEPARATOR_SET.has(group)) {
      pieces.push({ kind: 'separator', text: group });
    } else {
      return null;
    }
  }
  pieces.push({ kind: 'part', part: ENumberingPart.Sequence });
  const resetCycle = composeCycleOf(date);
  return {
    prefix,
    pattern: composeNumberingPattern(pieces),
    seqLength: last.length,
    resetCycle,
    startNumber: isSameCycle(resetCycle, date, effectiveFrom) ? Number(last) + 1 : 1,
  };
};
