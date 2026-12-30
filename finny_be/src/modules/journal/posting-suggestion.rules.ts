import { IPairableLine, splitIntoPairs } from './journal-pairs.rules';

/** `posting_suggestion_stats.normalizedDescription` is a varchar(255). */
const NORMALIZED_DESCRIPTION_MAX_LENGTH = 255;

/** What `dimensionKey` writes for a partner or an expense item the entry does not name. */
const NO_DIMENSION = '-';

/** What a sample transaction of FIN-02 separates its keywords with: "thuê văn phòng, tiền nhà". */
const KEYWORD_SEPARATOR = /[,;\n]/;

/**
 * QT-42: a description as the suggestions compare it, without its Vietnamese marks, in lower case
 * and without digits, so "Thuê văn phòng tháng 1" and "THUE VAN PHONG THANG 2" are one. The spaces
 * a digit leaves behind are folded into one. The counting and the asking read it the same way, and
 * the subtraction of QT-43 b too: it is cut to the column.
 */
export const normalizeSuggestionText = (text: string): string =>
  text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[đĐ]/g, 'd')
    .toLowerCase()
    .replace(/\d+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, NORMALIZED_DESCRIPTION_MAX_LENGTH)
    .trimEnd();

/**
 * QT-41 a: a sample transaction is suggested when one of its keywords is in the description, as
 * whole words, both normalized as QT-42 says.
 */
export const matchesKeywords = (
  normalizedDescription: string,
  keywords: string | null,
): boolean => {
  if (normalizedDescription === '' || keywords === null) {
    return false;
  }
  const words = ` ${normalizedDescription} `;
  return keywords
    .split(KEYWORD_SEPARATOR)
    .map(normalizeSuggestionText)
    .some((keyword) => keyword !== '' && words.includes(` ${keyword} `));
};

/** A line of a posted entry, as far as the statistics are concerned. */
export interface IStatLine extends IPairableLine {
  accountId: string;
  partnerId: string | null;
  expenseItemId: string | null;
}

/** One row of `posting_suggestion_stats` an entry adds to, or takes from. */
export interface ISuggestionStatKey {
  normalizedDescription: string;
  partnerId: string | null;
  expenseItemId: string | null;
  dimensionKey: string;
  debitAccountId: string;
  creditAccountId: string;
}

const firstNamed = (
  lines: readonly IStatLine[],
  field: 'partnerId' | 'expenseItemId',
): string | null => lines.find((line) => line[field] !== null)?.[field] ?? null;

/**
 * Data-design 3.14: the distinct pairs of accounts of an entry, split as every other reader splits
 * it (`splitIntoPairs`, D-19), each counted once. The partner and the expense item are the entry's:
 * the first a line names, in the order of the lines.
 */
export const composeSuggestionStatKeys = (
  description: string,
  lines: readonly IStatLine[],
): ISuggestionStatKey[] => {
  const ordered = [...lines].sort((a, b) => a.lineNo - b.lineNo);
  const accountOf = new Map(ordered.map(({ lineNo, accountId }) => [lineNo, accountId]));
  const partnerId = firstNamed(ordered, 'partnerId');
  const expenseItemId = firstNamed(ordered, 'expenseItemId');
  const keys = new Map<string, ISuggestionStatKey>();
  splitIntoPairs(ordered).forEach(({ debitLineNo, creditLineNo }) => {
    const debitAccountId = accountOf.get(debitLineNo);
    const creditAccountId = accountOf.get(creditLineNo);
    if (debitAccountId === undefined || creditAccountId === undefined) {
      return;
    }
    keys.set(`${debitAccountId}:${creditAccountId}`, {
      normalizedDescription: normalizeSuggestionText(description),
      partnerId,
      expenseItemId,
      dimensionKey: `${partnerId ?? NO_DIMENSION}:${expenseItemId ?? NO_DIMENSION}`,
      debitAccountId,
      creditAccountId,
    });
  });
  return [...keys.values()];
};

/** An entry as the statistics read it. */
export interface IStatEntry {
  description: string;
  lines: readonly IStatLine[];
}

/** A row of `posting_suggestion_stats`, and how many entries of a batch use it. */
export interface ISuggestionStatUse extends ISuggestionStatKey {
  useCount: number;
}

/** The rows the entries of a batch add to, each once: a statement moves a row one time only. */
export const countSuggestionStatUses = (entries: readonly IStatEntry[]): ISuggestionStatUse[] => {
  const uses = new Map<string, ISuggestionStatUse>();
  entries
    .flatMap(({ description, lines }) => composeSuggestionStatKeys(description, lines))
    .forEach((key) => {
      const row = JSON.stringify([
        key.normalizedDescription,
        key.dimensionKey,
        key.debitAccountId,
        key.creditAccountId,
      ]);
      uses.set(row, { ...key, useCount: (uses.get(row)?.useCount ?? 0) + 1 });
    });
  return [...uses.values()];
};

/** The statistics of one pair of accounts, summed over the rows the question matches. */
export interface IPairUse {
  debitAccount: { code: string };
  creditAccount: { code: string };
  useCount: number;
  lastUsedAt: Date;
}

const compareText = (a: string, b: string): number => {
  if (a === b) return 0;
  return a < b ? -1 : 1;
};

/**
 * QT-43 a: the most used first; of two used as often, the one used last. Pairs posted at the same
 * moment, by one entry, come in the order of their accounts so that a list does not change between
 * two readings.
 */
export const sortPairUses = <TUse extends IPairUse>(uses: readonly TUse[]): TUse[] =>
  [...uses].sort(
    (a, b) =>
      b.useCount - a.useCount ||
      b.lastUsedAt.getTime() - a.lastUsedAt.getTime() ||
      compareText(a.debitAccount.code, b.debitAccount.code) ||
      compareText(a.creditAccount.code, b.creditAccount.code),
  );
