import { EEntrySide, EJournalEntryInputMode, EPostingSuggestionKind } from '@finny/shared';

import type { ICodedRef, IPostingSuggestionQuery, TPostingSuggestion } from '@finny/shared';

import type {
  TEntryFormValues,
  TEntryLineFormValues,
  TEntrySideFormValues,
} from '../../form-schemas';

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

interface ISuggestedAccount {
  side: EEntrySide;
  tracksPartner: boolean;
}

/** The row waits for the account of its partner, on the side its amount is typed on, if it is. */
const isPartnerOf = (
  { side, tracksPartner }: ISuggestedAccount,
  { partner, debit, credit }: TEntryLineFormValues,
): boolean => {
  const typedOnOtherSide = side === EEntrySide.Debit ? credit : debit;
  return tracksPartner && partner !== null && (typedOnOtherSide ?? 0) === 0;
};

/**
 * `placeInRows` for the accounts of a suggestion in "Từng dòng". A partner may be chosen before the
 * account of its line: that line takes an account that tracks partners, or the partner would go.
 */
export const placeAccounts = (
  accounts: ISuggestedAccount[],
  lines: TEntryLineFormValues[],
): number[] => {
  const empty = lines.flatMap((line, row) => (line.account === null ? [row] : []));
  const kept = new Map<ISuggestedAccount, number>();
  const isFree = (row: number): boolean => ![...kept.values()].includes(row);
  accounts.forEach((account) => {
    const row = empty.find((at) => {
      const line = lines[at];
      return isFree(at) && line !== undefined && isPartnerOf(account, line);
    });
    if (row !== undefined) kept.set(account, row);
  });
  const others = accounts.filter((account) => !kept.has(account));
  const rows = placeInRows(empty.filter(isFree), lines.length, others.length);
  return accounts.map((account) => kept.get(account) ?? rows[others.indexOf(account)] ?? 0);
};

interface IBothSides<TSide> {
  debit: TSide;
  credit: TSide;
}

/**
 * For the two sides of a pair, or the two lines it is entered on: a partner chosen on the side whose
 * account tracks none goes to the other side, where the account does and no partner was chosen.
 */
export const keepPairPartner = <TSide extends TEntrySideFormValues>(
  { debit, credit }: IBothSides<TSide>,
  tracksPartner: IBothSides<boolean>,
): IBothSides<TSide> => {
  const takeFrom = (other: TSide, own: TSide): TSide => ({
    ...own,
    partner: own.partner ?? other.partner,
  });
  if (tracksPartner.debit === tracksPartner.credit) return { debit, credit };
  return tracksPartner.debit
    ? { debit: takeFrom(credit, debit), credit }
    : { debit, credit: takeFrom(debit, credit) };
};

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
