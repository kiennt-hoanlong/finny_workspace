import { EJournalEntryInputMode, EPostingSuggestionKind } from '@finny/shared';

import type { ICodedRef, IPostingSuggestionQuery, TPostingSuggestion } from '@finny/shared';

import type { TEntryFormValues } from '../../form-schemas';

/** A pair of accounts a suggestion brings. */
export interface ISuggestedPair {
  debitAccount: ICodedRef;
  creditAccount: ICodedRef;
}

/** A suggestion from the history is one pair; one from a "nghiệp vụ mẫu" has the pairs of it. */
export const getSuggestedPairs = (suggestion: TPostingSuggestion): ISuggestedPair[] =>
  suggestion.kind === EPostingSuggestionKind.History
    ? [{ debitAccount: suggestion.debitAccount, creditAccount: suggestion.creditAccount }]
    : suggestion.lines;

/**
 * The rows that take what a suggestion brings, one each, in order: the empty ones first (UC 4.3
 * bước 4), then new rows after the last.
 */
export const placeInRows = (emptyRows: number[], rowCount: number, count: number): number[] =>
  Array.from({ length: count }, (_, at) => emptyRows[at] ?? rowCount + at - emptyRows.length);

/** A description of digits alone says nothing: the backend drops the digits (QT-42), then refuses. */
const hasWords = (description: string): boolean => /[^\d\s]/.test(description);

const firstOf = (refs: (ICodedRef | null)[]): string | undefined =>
  refs.find((ref) => ref !== null)?.id;

/**
 * What the suggestions are asked from (route 1.7): the description, and the first partner and the
 * first expense item of the rows. `null` while the form has none of the three.
 */
export const getSuggestionQuery = (
  typed: string,
  values: Pick<TEntryFormValues, 'inputMode' | 'lines' | 'pairs'>,
): IPostingSuggestionQuery | null => {
  const description = hasWords(typed) ? typed : '';
  const sides =
    values.inputMode === EJournalEntryInputMode.Pair
      ? values.pairs.flatMap((pair) => [pair.debit, pair.credit])
      : values.lines;
  const partnerId = firstOf(sides.map((side) => side.partner));
  const expenseItemId = firstOf(sides.map((side) => side.expenseItem));
  if (!description && !partnerId && !expenseItemId) return null;
  return {
    ...(description ? { description } : {}),
    ...(partnerId ? { partnerId } : {}),
    ...(expenseItemId ? { expenseItemId } : {}),
  };
};
